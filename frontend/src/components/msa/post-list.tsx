import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, FileText, Lock, Plus, Trophy } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { avatarFor } from "@/lib/msa-data";
import { POST_LABEL, usePostList, type PostType } from "@/lib/posts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const INTRO: Record<PostType, string> = {
  achievement: "Results, awards and selections our members are proud of.",
  blog: "Stories and thoughts written by members.",
};

/** The Achievements and Blogs pages: approved posts, newest first, paginated. */
export function PostList({ type }: { type: PostType }) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const list = usePostList(type, page);
  const label = POST_LABEL[type];
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;
  const Icon = type === "achievement" ? Trophy : FileText;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold sm:text-3xl">{label.many}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{INTRO[type]}</p>
        </div>
        {user && (
          <div className="flex gap-2">
            <Button asChild variant="outline" className="min-h-11 rounded-xl"><Link to="/my-posts">My posts</Link></Button>
            <Button asChild className="min-h-11 rounded-xl"><Link to="/posts/new" search={{ type }}><Plus className="size-4" /> Share {label.one.toLowerCase()}</Link></Button>
          </div>
        )}
      </header>

      {list.isPending ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl border bg-card" />)}</div>
      ) : list.isError ? (
        <p className="mt-8 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">Couldn't load. Please refresh the page.</p>
      ) : list.data.items.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nothing here yet.{user ? ` Be the first to share one.` : ""}
        </p>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.data.items.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.04, type: "spring", stiffness: 240, damping: 24 }}>
              <Link to="/posts/$id" params={{ id: String(p.id) }} className="card-hover block h-full overflow-hidden rounded-2xl border bg-card">
                <div className="aspect-[16/9] bg-secondary">
                  {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
                    : <span className="grid size-full place-items-center text-muted-foreground"><Icon className="size-8" /></span>}
                </div>
                <div className="p-5">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <img src={p.author.photoUrl ?? avatarFor(p.author.fullName)} alt="" className="size-6 rounded-full bg-secondary object-cover" />
                    <span className="truncate">{p.author.fullName}</span>
                    <span>·</span>
                    <span className="shrink-0">{format(new Date(p.createdAt), "d MMM yyyy")}</span>
                    {p.audience === "members" && <Badge variant="secondary" className="ml-auto shrink-0 rounded-full"><Lock className="size-3" /> Members</Badge>}
                  </div>
                  <h2 className="mt-2 line-clamp-2 text-lg font-bold leading-snug">{p.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.excerpt}</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}

      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pages">
          <Button variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></Button>
          <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
          <Button variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></Button>
        </nav>
      )}
      {!user && <p className="mt-6 text-center text-xs text-muted-foreground">Sign in to see members-only posts and share your own.</p>}
    </div>
  );
}
