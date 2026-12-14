import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { POST_LABEL, postKeys, usePost } from "@/lib/posts";
import { PostForm } from "@/components/msa/post-form";
import { hideUnless } from "@/lib/features";

export const Route = createFileRoute("/posts/$id/edit")({
  beforeLoad: hideUnless("posts"),
  head: () => ({ meta: [{ title: "Edit — Mymensingh Student Association" }] }),
  component: EditPost,
});

function EditPost() {
  const { id } = Route.useParams();
  const post = usePost(Number(id));
  const { isModerator } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  if (post.isPending) return <div className="mx-auto max-w-3xl px-4 sm:px-6">Loading…</div>;
  if (post.isError || !post.data.canEdit) return <div className="mx-auto max-w-3xl px-4 sm:px-6">You can only edit your own posts.</div>;
  const p = post.data;
  const live = p.status === "approved";

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <Link to="/posts/$id" params={{ id }} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Back</Link>
      <h1 className="mt-2 text-2xl font-semibold">Edit {POST_LABEL[p.type].one.toLowerCase()}</h1>
      <div className="mt-6">
        <PostForm kind={POST_LABEL[p.type].one} initial={p.pendingEdit?.data ?? p} submitLabel={isModerator ? "Save" : "Submit for review"}
          note={isModerator ? "Your changes go live right away." : live ? "Your published version stays live until a moderator approves the changes." : "Saving sends it to a moderator for review again."}
          onSubmit={async (input) => {
            await api(`/posts/${p.id}`, "PUT", input);
            toast.success(isModerator ? "Saved" : "Submitted for review");
            await queryClient.invalidateQueries({ queryKey: postKeys.all });
            navigate({ to: "/posts/$id", params: { id } });
          }} />
      </div>
    </div>
  );
}
