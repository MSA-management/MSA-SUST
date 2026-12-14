import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { useAuth } from "./auth";
import { eventKeys, type PaymentGroup, type ReviewItem } from "./events";
import { committeeKeys, type CommitteeReviewItem } from "./people";
import { postKeys, type ReviewPost } from "./posts";
import { FEATURES } from "./features";

export type ResetRequest = {
  id: number;
  contact: string | null;
  message: string | null;
  createdAt: string;
  userId: number;
  username: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "member" | "moderator" | "admin";
};

export const resetRequestKeys = { all: ["password-reset", "requests"] as const };

/** Open "forgot password" requests this staff member may handle. */
export function useResetRequests(enabled = true) {
  return useQuery({
    queryKey: resetRequestKeys.all,
    queryFn: () => api<ResetRequest[]>("/password-reset/requests"),
    enabled,
  });
}

/**
 * What is waiting for the signed-in staff member, for the dashboard sidebar badges and the
 * overview cards. Uses the same query keys as the queue pages, so the data is shared.
 * Admins: events and committees to approve. Moderators: payments and posts to review.
 */
export function useStaffCounts() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isModerator = user?.role === "moderator";

  const events = useQuery({
    queryKey: eventKeys.review,
    queryFn: () => api<ReviewItem[]>("/events/review"),
    enabled: isAdmin || isModerator,
  });
  const committees = useQuery({
    queryKey: committeeKeys.review,
    queryFn: () => api<CommitteeReviewItem[]>("/committee/review"),
    enabled: isAdmin,
  });
  const payments = useQuery({
    queryKey: eventKeys.payments,
    queryFn: () => api<PaymentGroup[]>("/events/payments"),
    enabled: isModerator,
  });
  const posts = useQuery({
    queryKey: postKeys.review,
    queryFn: () => api<ReviewPost[]>("/posts/review"),
    enabled: isModerator && FEATURES.posts,
  });

  const resets = useResetRequests(isAdmin || isModerator);

  const eventsWaiting = events.data?.filter((e) => e.status === "pending" || e.hasPendingRevision).length ?? 0;
  const committeesWaiting = committees.data?.filter((c) => c.hasPendingChange).length ?? 0;
  return {
    approvals: eventsWaiting + committeesWaiting,
    eventsWaiting,
    committeesWaiting,
    payments: payments.data?.reduce((n, g) => n + g.registrations.length, 0) ?? 0,
    posts: posts.data?.length ?? 0,
    passwordRequests: resets.data?.length ?? 0,
    /** The moderator's events that are not live yet or were sent back. */
    eventsInReview: events.data ?? [],
    loading: events.isPending,
  };
}
