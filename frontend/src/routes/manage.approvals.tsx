import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { eventKeys, type ReviewItem } from "@/lib/events";
import { committeeKeys, type CommitteeReviewItem } from "@/lib/people";
import { ApprovalActions } from "@/components/msa/approval-actions";
import { ReviewBadge } from "@/components/msa/review-badge";

export const Route = createFileRoute("/manage/approvals")({
  head: () => ({ meta: [{ title: "Approvals — Mymensingh Student Association" }] }),
  component: Approvals,
});

/** Admin queue: new events, edits of published events, and committees. */
function Approvals() {
  const { isLoading, isAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !isAdmin) navigate({ to: "/manage" });
  }, [isLoading, isAdmin, navigate]);

  const review = useQuery({
    queryKey: eventKeys.review,
    queryFn: () => api<ReviewItem[]>("/events/review"),
    enabled: isAdmin,
  });
  const committees = useQuery({
    queryKey: committeeKeys.review,
    queryFn: () => api<CommitteeReviewItem[]>("/committee/review"),
    enabled: isAdmin,
  });
  if (!isAdmin) return null;
  const waitingCommittees = committees.data?.filter((c) => c.hasPendingChange) ?? [];

  // Rejected events wait for the moderator, not the admin.
  const waiting = review.data?.filter((e) => e.status === "pending" || e.hasPendingRevision) ?? [];

  return (
    <div>
      <h1 className="text-2xl font-semibold">Approvals</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Open an event to see everything before deciding. Rejecting needs a reason.
      </p>

      <h2 className="mt-8 text-lg font-bold">Events</h2>
      {review.isPending ? (
        <div className="mt-4 h-40 animate-pulse rounded-2xl border bg-card" />
      ) : waiting.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No events waiting.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {waiting.map((e) => (
            <li key={e.id} className="rounded-2xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to="/events/$id"
                    params={{ id: String(e.id) }}
                    className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                  >
                    {e.title} <ExternalLink className="size-3.5" />
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(e.startsAt), "d MMM yyyy, h:mm a")} · {e.venue} · by{" "}
                    {e.createdBy}
                  </p>
                </div>
                <ReviewBadge item={e} />
              </div>
              <div className="mt-3">
                <ApprovalActions
                  eventId={e.id}
                  title={e.title}
                  isRevision={e.status === "published"}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <section className="mt-10">
        <h2 className="text-lg font-bold">Committees</h2>
        {committees.isPending ? (
          <div className="mt-4 h-20 animate-pulse rounded-2xl border bg-card" />
        ) : waitingCommittees.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No committees waiting.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {waitingCommittees.map((c) => (
              <li key={c.id}>
                <Link
                  to="/committee/$id/edit"
                  params={{ id: String(c.id) }}
                  className="flex min-h-11 items-center gap-3 rounded-2xl border bg-card p-4 hover:bg-accent/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">Committee {c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.status === "approved" ? "Edit of a live committee" : "New committee"} · by {c.createdBy}
                    </p>
                  </div>
                  <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
