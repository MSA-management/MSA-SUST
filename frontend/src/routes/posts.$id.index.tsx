import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, Check, Lock, Pencil, Trash2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { avatarFor } from "@/lib/msa-data";
import { POST_LABEL, postKeys, usePost, type PostDetail } from "@/lib/posts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DeletePostButton } from "@/components/msa/delete-post-button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { hideUnless } from "@/lib/features";

export const Route = createFileRoute("/posts/$id/")({
  beforeLoad: hideUnless("posts"),
  head: () => ({ meta: [{ title: "Post — Mymensingh Student Association" }] }),
  component: PostPage,
});

const STATUS_TEXT = { pending: "Waiting for review", rejected: "Not approved", removed: "Removed by a moderator", approved: "Published" };

function PostPage() {
  const { id } = Route.useParams();
  const post = usePost(Number(id));
  if (post.isPending) return <div className="mx-auto max-w-3xl px-4 sm:px-6"><div className="h-80 animate-pulse rounded-3xl border bg-card" /></div>;
  if (post.isError) {
    return (
      <div className="mx-auto max-w-xl px-4 text-center sm:px-6">
        <h1 className="text-2xl font-bold">{post.error instanceof ApiError && post.error.status === 404 ? "Post not found" : "Couldn't load the post"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">It may be members-only, waiting for review, or removed.</p>
        <Button asChild variant="outline" className="mt-6 min-h-11 rounded-xl"><Link to="/blogs">Blogs</Link></Button>
      </div>
    );
  }
  return <PostView post={post.data} />;
}

function PostView({ post: p }: { post: PostDetail }) {
  const { user } = useAuth();
  const label = POST_LABEL[p.type];
  const showStatus = p.status !== "approved" || p.pendingEdit || p.feedback;
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <Link to={label.path} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {label.many}</Link>

      {showStatus && (p.canEdit || user?.role === "moderator") && (
        <div className={`mt-2 rounded-2xl border p-4 text-sm ${p.status === "rejected" || p.status === "removed" ? "border-destructive/40 bg-destructive/5" : "border-primary/40 bg-primary/5"}`}>
          <p className="font-semibold">{p.pendingEdit ? "Your edit is waiting for review; the published version is shown." : STATUS_TEXT[p.status]}</p>
          {p.feedback && <p className="mt-1 text-muted-foreground">Moderator feedback: {p.feedback}</p>}
        </div>
      )}

      <article className="mt-2 overflow-hidden rounded-3xl border bg-card">
        {p.imageUrl && <img src={p.imageUrl} alt="" className="aspect-video w-full bg-secondary object-cover" />}
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full">{label.one}</Badge>
            {p.audience === "members" && <Badge variant="secondary" className="rounded-full"><Lock className="size-3" /> Members only</Badge>}
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{p.title}</h1>
          <Link to="/directory/$username" params={{ username: p.author.username }} className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <img src={p.author.photoUrl ?? avatarFor(p.author.fullName)} alt="" className="size-7 rounded-full bg-secondary object-cover" />
            {p.author.fullName} · {format(new Date(p.createdAt), "d MMM yyyy")}
          </Link>
          <div className="mt-6 whitespace-pre-line text-[15px] leading-relaxed">{p.body}</div>
          {p.canEdit && <AuthorTools post={p} />}
          {user?.role === "moderator" && !p.canEdit && <ModeratorTools post={p} />}
        </div>
      </article>
    </div>
  );
}

function AuthorTools({ post: p }: { post: PostDetail }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const remove = async () => {
    try {
      await api(`/posts/${p.id}`, "DELETE");
      toast.success("Deleted");
      // Leave the page first, so the deleted post isn't fetched again.
      await navigate({ to: "/my-posts" });
      void queryClient.invalidateQueries({ queryKey: postKeys.all });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete");
    }
  };
  return (
    <div className="mt-8 flex flex-wrap gap-2 border-t pt-6">
      {p.status !== "removed" && (
        <Button asChild variant="outline" className="min-h-11 rounded-xl"><Link to="/posts/$id/edit" params={{ id: String(p.id) }}><Pencil className="size-4" /> Edit</Link></Button>
      )}
      <AlertDialog>
        <AlertDialogTrigger asChild><Button variant="outline" className="min-h-11 rounded-xl text-destructive"><Trash2 className="size-4" /> Delete</Button></AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{p.title}”?</AlertDialogTitle>
            <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-xl">Keep it</AlertDialogCancel>
            <AlertDialogAction className="min-h-11 rounded-xl bg-destructive text-white hover:bg-destructive/90" onClick={remove}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Moderators: approve / reject what is waiting (optional feedback), and delete any post. */
function ModeratorTools({ post: p }: { post: PostDetail }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const reviewing = p.status === "pending" || !!p.pendingEdit;

  const decide = async (action: "approve" | "reject") => {
    setBusy(true);
    try {
      await api(`/posts/${p.id}/${action}`, "POST", { feedback });
      toast.success(action === "approve" ? "Approved" : "Rejected");
      setFeedback("");
      await queryClient.invalidateQueries({ queryKey: postKeys.all });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 space-y-3 border-t pt-6">
      {reviewing && (
        <>
          <p className="text-sm font-semibold">{p.pendingEdit ? "Review this edit" : "Review"}</p>
          {p.pendingEdit && (
            <div className="rounded-xl border bg-background/50 p-3 text-sm">
              <p className="font-semibold">{p.pendingEdit.data.title}</p>
              <p className="mt-1 line-clamp-6 whitespace-pre-line text-muted-foreground">{p.pendingEdit.data.body}</p>
            </div>
          )}
          <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={500} placeholder="Feedback for the author (optional)" className="rounded-xl" />
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {reviewing && (
          <>
            <Button disabled={busy} onClick={() => decide("approve")} className="min-h-11 rounded-xl"><Check className="size-4" /> Approve</Button>
            <Button disabled={busy} variant="outline" onClick={() => decide("reject")} className="min-h-11 rounded-xl"><X className="size-4" /> Reject</Button>
          </>
        )}
        <DeletePostButton post={p} onDeleted={() => navigate({ to: POST_LABEL[p.type].path })} />
      </div>
    </div>
  );
}
