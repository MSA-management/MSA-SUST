import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { POST_LABEL, postKeys, usePostList, type PostType, type ReviewPost } from "@/lib/posts";
import { DeletePostButton } from "@/components/msa/delete-post-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FEATURES, hideUnless } from "@/lib/features";

export const Route = createFileRoute("/manage/posts")({
  beforeLoad: hideUnless("posts", "/manage"),
  head: () => ({ meta: [{ title: "Blogs & Achievements — Mymensingh Student Association" }] }),
  component: ManagePosts,
});

/**
 * Moderator page for member posts: the review queue, and the published blogs and achievements
 * with a Delete button on each.
 */
function ManagePosts() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const isModerator = user?.role === "moderator";
  useEffect(() => {
    if (!isLoading && !isModerator) navigate({ to: "/manage" });
  }, [isLoading, isModerator, navigate]);
  const queue = useQuery({ queryKey: postKeys.review, queryFn: () => api<ReviewPost[]>("/posts/review"), enabled: isModerator });
  if (!isModerator) return null;
  const waiting = queue.data?.length ?? 0;

  return (
    <div>
      <h1 className="text-2xl font-semibold">{FEATURES.blogs ? "Blogs & achievements" : "Achievements"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Review new posts and edits, or delete any published {FEATURES.blogs ? "blog or achievement" : "achievement"}. Open a post to read it in full.
      </p>
      <Tabs defaultValue={waiting ? "review" : "achievement"} className="mt-6">
        <TabsList className="rounded-xl">
          <TabsTrigger value="review" className="min-h-9 rounded-lg px-4">
            To review{waiting ? ` (${waiting})` : ""}
          </TabsTrigger>
          {FEATURES.blogs && <TabsTrigger value="blog" className="min-h-9 rounded-lg px-4">Blogs</TabsTrigger>}
          <TabsTrigger value="achievement" className="min-h-9 rounded-lg px-4">Achievements</TabsTrigger>
        </TabsList>
        <TabsContent value="review">
          <ReviewQueue items={queue.data} loading={queue.isPending} />
        </TabsContent>
        <TabsContent value="blog">
          <Published type="blog" />
        </TabsContent>
        <TabsContent value="achievement">
          <Published type="achievement" />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ReviewQueue({ items, loading }: { items: ReviewPost[] | undefined; loading: boolean }) {
  if (loading) return <div className="mt-4 h-32 animate-pulse rounded-lg border" />;
  if (!items?.length) return <Empty>Nothing to review.</Empty>;
  return (
    <ul className="mt-4 divide-y rounded-lg border bg-card">
      {items.map((p) => (
        <li key={p.id}>
          <Link to="/posts/$id" params={{ id: String(p.id) }} className="flex min-h-11 items-center gap-3 p-4 hover:bg-accent/40">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{p.title}</p>
              <p className="text-xs text-muted-foreground">
                {POST_LABEL[p.type].one} by {p.author.fullName} · {formatDistanceToNow(new Date(p.updatedAt), { addSuffix: true })}
              </p>
            </div>
            <Badge variant={p.hasPendingEdit ? "secondary" : "default"} className="shrink-0 rounded-full">
              {p.hasPendingEdit ? "Edit" : "New"}
            </Badge>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Published posts of one type, newest first, 12 per page, each with Delete. */
function Published({ type }: { type: PostType }) {
  const [page, setPage] = useState(1);
  const list = usePostList(type, page);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;

  if (list.isPending) return <div className="mt-4 h-32 animate-pulse rounded-lg border" />;
  if (list.isError) return <Empty>Couldn't load. Please refresh the page.</Empty>;
  if (!list.data.items.length) return <Empty>No published {POST_LABEL[type].many.toLowerCase()}.</Empty>;

  return (
    <>
      <p className="mt-4 text-sm text-muted-foreground">{list.data.total} published</p>
      <ul className="mt-2 divide-y rounded-lg border bg-card">
        {list.data.items.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
            {p.imageUrl && <img src={p.imageUrl} alt="" className="size-12 shrink-0 rounded-md bg-secondary object-cover" />}
            <div className="min-w-0 flex-1">
              <Link to="/posts/$id" params={{ id: String(p.id) }} className="block truncate font-semibold hover:underline">
                {p.title}
              </Link>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {p.author.fullName} · {format(new Date(p.createdAt), "d MMM yyyy")}
                {p.audience === "members" && <><Lock className="size-3" /> Members only</>}
              </p>
            </div>
            <DeletePostButton post={{ id: p.id, type, title: p.title }} size="sm" />
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-center gap-3" aria-label="Pages">
          <Button variant="outline" size="icon" className="size-10 rounded-md" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
          <Button variant="outline" size="icon" className="size-10 rounded-md" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            <ChevronRight className="size-4" />
          </Button>
        </nav>
      )}
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">{children}</p>;
}
