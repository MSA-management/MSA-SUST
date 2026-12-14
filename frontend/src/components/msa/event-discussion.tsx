import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Loader2, MessagesSquare, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { avatarFor } from "@/lib/msa-data";
import { eventKeys, useComments, type EventComment, type EventDetail } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/** Questions and comments on an event, with replies. Signed-in people only. */
export function EventDiscussion({ event: e }: { event: EventDetail }) {
  const { user } = useAuth();
  const comments = useComments(e.id, !!user);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.comments(e.id) });
  const open = e.status === "published";

  const remove = async (id: number) => {
    if (!window.confirm("Delete this comment? Replies to it go too.")) return;
    try {
      await api(`/events/${e.id}/comments/${id}`, "DELETE");
      toast.success("Deleted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete");
    }
    await refresh();
  };

  return (
    <section id="discussion" className="scroll-mt-28 rounded-3xl border bg-card p-6">
      <h2 className="flex items-center gap-2 font-bold">
        <MessagesSquare className="size-4 text-primary" /> Questions &amp; discussion
        {comments.data && comments.data.length > 0 && (
          <span className="text-sm font-normal text-muted-foreground">({comments.data.length})</span>
        )}
      </h2>

      {!user ? (
        <p className="mt-3 text-sm text-muted-foreground">
          <Link to="/auth" className="font-medium text-brand-blue hover:underline">
            Sign in
          </Link>{" "}
          to ask the organisers a question or join the discussion.
        </p>
      ) : (
        <>
          {open && <CommentForm eventId={e.id} parentId={null} onPosted={refresh} />}
          {comments.isPending ? (
            <div className="mt-4 h-20 animate-pulse rounded-xl border" />
          ) : comments.data?.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No questions yet. Be the first to ask.</p>
          ) : (
            <ul className="mt-5 space-y-5">
              {comments.data?.map((q) => (
                <li key={q.id}>
                  <Comment comment={q} onDelete={remove} />
                  <div className="ml-11 mt-3 space-y-3 border-l pl-4">
                    {q.replies.map((r) => (
                      <Comment key={r.id} comment={r} onDelete={remove} />
                    ))}
                    {open && <ReplyToggle eventId={e.id} parentId={q.id} onPosted={refresh} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function Comment({ comment: c, onDelete }: { comment: EventComment; onDelete: (id: number) => void }) {
  const name = c.author.username ? (
    <Link
      to="/directory/$username"
      params={{ username: c.author.username }}
      className="font-medium hover:text-brand-blue hover:underline"
    >
      {c.author.fullName}
    </Link>
  ) : (
    <span className="font-medium">{c.author.fullName}</span>
  );
  return (
    <div className="flex gap-3">
      <img
        src={c.author.photoUrl ?? avatarFor(c.author.fullName)}
        alt=""
        className="size-8 shrink-0 rounded-full border object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          {name}
          {c.organiser && (
            <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[11px] font-medium text-brand-blue">
              Organiser
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
          </span>
        </p>
        <p className="mt-1 whitespace-pre-line break-words text-sm">{c.body}</p>
      </div>
      {c.canDelete && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete comment"
          className="size-9 shrink-0 text-muted-foreground hover:text-brand-red"
          onClick={() => onDelete(c.id)}
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

function ReplyToggle(props: { eventId: number; parentId: number; onPosted: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-xs font-medium text-brand-blue hover:underline">
        Reply
      </button>
    );
  }
  return <CommentForm {...props} onPosted={async () => { setOpen(false); await props.onPosted(); }} />;
}

function CommentForm({
  eventId,
  parentId,
  onPosted,
}: {
  eventId: number;
  parentId: number | null;
  onPosted: () => Promise<unknown>;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      await api(`/events/${eventId}/comments`, "POST", { body, parentId });
      setBody("");
      await onPosted();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not post");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={parentId ? "space-y-2" : "mt-4 space-y-2"}>
      <Textarea
        required
        maxLength={1000}
        value={body}
        onChange={(ev) => setBody(ev.target.value)}
        aria-label={parentId ? "Your reply" : "Your question or comment"}
        placeholder={parentId ? "Write a reply" : "Ask a question or leave a comment"}
        className="min-h-20 rounded-xl"
        autoFocus={!!parentId}
      />
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={busy || !body.trim()} className="min-h-10 rounded-xl">
          {busy && <Loader2 className="size-4 animate-spin" />}
          {parentId ? "Reply" : "Post"}
        </Button>
      </div>
    </form>
  );
}
