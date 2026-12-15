import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { notificationKeys, OPTIONAL_TYPE_LABEL, useNotificationActions, type AppNotification } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [{ title: "Notifications — Mymensingh Student Association" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { markAllRead, markRead } = useNotificationActions();
  useEffect(() => { if (!isLoading && !user) navigate({ to: "/auth" }); }, [isLoading, user, navigate]);

  const list = useInfiniteQuery({
    queryKey: [...notificationKeys.all, "page"],
    queryFn: ({ pageParam }) => api<{ items: AppNotification[]; nextBefore: number | null }>(`/notifications?limit=30${pageParam ? `&before=${pageParam}` : ""}`),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    enabled: !!user,
  });
  const prefs = useQuery({
    queryKey: notificationKeys.preferences,
    queryFn: () => api<Record<string, boolean>>("/notifications/preferences"),
    enabled: !!user,
  });
  if (!user) return null;

  const toggle = async (type: string, enabled: boolean) => {
    try {
      const saved = await api<Record<string, boolean>>("/notifications/preferences", "PUT", { [type]: enabled });
      queryClient.setQueryData(notificationKeys.preferences, saved);
    } catch {
      toast.error("Could not save the setting");
    }
  };
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">Notifications</h1>
        <Button variant="outline" className="min-h-11 rounded-xl" onClick={() => markAllRead()}>Mark all read</Button>
      </header>
      <p className="mt-2 text-sm text-muted-foreground">Notifications appear here when you open the site. Older than 90 days are removed.</p>

      {list.isPending ? <div className="mt-6 h-40 animate-pulse rounded-2xl border bg-card" /> : items.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">No notifications yet.</p>
      ) : (
        <ul className="mt-6 space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <button type="button" className={cn("block w-full rounded-2xl border p-4 text-left text-foreground hover:bg-accent/40", n.readAt ? "bg-card" : "border-primary/40 bg-primary/5")}
                onClick={() => {
                  if (!n.readAt) void markRead(n.id);
                  if (n.link?.startsWith("/")) navigate({ to: n.link });
                  else if (n.link) window.open(n.link, "_blank", "noopener,noreferrer");
                }}>
                <p className="font-semibold">{n.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
                <p className="mt-2 text-xs text-muted-foreground">{format(new Date(n.createdAt), "d MMM yyyy, h:mm a")}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <Button variant="outline" className="mt-4 min-h-11 w-full rounded-xl" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>Load older</Button>
      )}

      <section className="mt-10 rounded-3xl border bg-card p-6">
        <h2 className="font-bold">Settings</h2>
        <p className="mt-1 text-sm text-muted-foreground">Notifications about your own events, payments and posts always arrive.</p>
        <div className="mt-4 space-y-2">
          {Object.entries(OPTIONAL_TYPE_LABEL).map(([type, label]) => (
            <label key={type} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
              {label}
              <Switch aria-label={label} checked={prefs.data?.[type] ?? true} disabled={!prefs.data} onCheckedChange={(v) => toggle(type, v)} />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
