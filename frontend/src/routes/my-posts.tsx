import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { ChevronRight, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { POST_LABEL, postKeys, type MyPost, type PostStatus } from "@/lib/posts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FEATURES, hideUnless } from "@/lib/features";

export const Route = createFileRoute("/my-posts")({
  beforeLoad: hideUnless("posts"),
  head: () => ({ meta: [{ title: "My Posts — Mymensingh Student Association" }] }),
  component: MyPosts,
});

const STATUS: Record<PostStatus, { label: string; className: string }> = {
  approved: { label: "Published", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  pending: { label: "In review", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  rejected: { label: "Not approved", className: "bg-destructive/15 text-destructive" },
  removed: { label: "Removed", className: "bg-muted text-muted-foreground" },
};

/** Every achievement and blog the member wrote, with status and moderator feedback. */
function MyPosts() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!isLoading && !user) navigate({ to: "/auth" }); }, [isLoading, user, navigate]);
  const mine = useQuery({ queryKey: postKeys.mine, queryFn: () => api<MyPost[]>("/posts/mine"), enabled: !!user });
  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">My posts</h1>
        <div className="flex gap-2">
          <Button asChild variant="outline" className="min-h-11 rounded-xl"><Link to="/posts/new" search={{ type: "achievement" }}><Plus className="size-4" /> Achievement</Link></Button>
          {FEATURES.blogs && <Button asChild className="min-h-11 rounded-xl"><Link to="/posts/new" search={{ type: "blog" }}><Plus className="size-4" /> Blog</Link></Button>}
        </div>
      </header>
      {mine.isPending ? <div className="mt-6 h-32 animate-pulse rounded-2xl border bg-card" /> : !mine.data?.length ? (
        <p className="mt-6 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">You haven't shared anything yet.</p>
      ) : (
        <ul className="mt-6 space-y-2">
          {mine.data.map((p) => (
            <li key={p.id}>
              <Link to="/posts/$id" params={{ id: String(p.id) }} className="flex min-h-11 items-center gap-3 rounded-2xl border bg-card p-4 hover:bg-accent/40">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.title}</p>
                  <p className="text-xs text-muted-foreground">{POST_LABEL[p.type].one} · updated {formatDistanceToNow(new Date(p.updatedAt), { addSuffix: true })}{p.hasPendingEdit ? " · edit in review" : ""}</p>
                  {p.feedback && <p className="mt-1 text-sm text-muted-foreground">Feedback: {p.feedback}</p>}
                </div>
                <Badge className={`shrink-0 rounded-full border-0 ${STATUS[p.status].className}`}>{STATUS[p.status].label}</Badge>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
