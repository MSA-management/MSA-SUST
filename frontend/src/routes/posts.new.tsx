import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { POST_LABEL, postKeys, type PostType } from "@/lib/posts";
import { PostForm } from "@/components/msa/post-form";
import { FEATURES, hideUnless } from "@/lib/features";

export const Route = createFileRoute("/posts/new")({
  beforeLoad: hideUnless("posts"),
  validateSearch: (s: Record<string, unknown>): { type: PostType } => ({ type: s["type"] === "achievement" || !FEATURES.blogs ? "achievement" : "blog" }),
  head: () => ({ meta: [{ title: "Share — Mymensingh Student Association" }] }),
  component: NewPost,
});

function NewPost() {
  const { type }: { type: PostType } = Route.useSearch();
  const { user, isLoading, isModerator } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => { if (!isLoading && !user) navigate({ to: "/auth" }); }, [isLoading, user, navigate]);
  if (!user) return null;
  const label = POST_LABEL[type];

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <h1 className="text-2xl font-semibold">Share {label.one.toLowerCase()}</h1>
      <div className="mt-6">
        <PostForm kind={label.one} submitLabel={isModerator ? "Publish" : "Submit for review"}
          note={isModerator ? "As staff, your post is published right away (and recorded in the audit log)." : "A moderator reviews it before anyone else can see it. You'll be notified of the decision."}
          onSubmit={async (input) => {
            const created = await api<{ id: number }>("/posts", "POST", { ...input, type });
            toast.success(isModerator ? "Published" : "Submitted for review");
            await queryClient.invalidateQueries({ queryKey: postKeys.all });
            navigate({ to: "/posts/$id", params: { id: String(created.id) } });
          }} />
      </div>
    </div>
  );
}
