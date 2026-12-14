import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { FEATURES } from "./features";

export type AppNotification = {
  id: number;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export const notificationKeys = {
  all: ["notifications"] as const,
  unread: ["notifications", "unread"] as const,
  latest: ["notifications", "latest"] as const,
  preferences: ["notifications", "preferences"] as const,
};

/** Unread count for the bell: checked on page load and every 60 seconds (plan.md, Module 8). */
export function useUnreadCount(enabled: boolean) {
  return useQuery({
    queryKey: notificationKeys.unread,
    queryFn: () => api<{ unread: number }>("/notifications/unread-count"),
    enabled,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useLatestNotifications(enabled: boolean) {
  return useQuery({
    queryKey: notificationKeys.latest,
    queryFn: () => api<{ items: AppNotification[]; nextBefore: number | null }>("/notifications?limit=10"),
    enabled,
  });
}

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  return {
    async markAllRead() {
      await api("/notifications/read-all", "POST");
      await refresh();
    },
    async markRead(id: number) {
      await api(`/notifications/${id}/read`, "POST");
      await refresh();
    },
  };
}

/** The notification types members can switch off, with friendly names. */
export const OPTIONAL_TYPE_LABEL: Record<string, string> = {
  "event.published": "New events",
  "event.reminder": "Reminder 24 hours before an event I'm registered for",
  "committee.published": "New committee announced",
  ...(FEATURES.announcements ? { announcement: "Announcements from moderators" } : {}),
};
