import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { formatDistanceToNow } from "date-fns";
import { Bell } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLatestNotifications, useNotificationActions, useUnreadCount, type AppNotification } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/** Bell with unread count and the latest 10 notifications. Hidden for visitors. */
export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount(!!user);
  const latest = useLatestNotifications(!!user && open);
  const { markAllRead, markRead } = useNotificationActions();
  const navigate = useNavigate();
  if (!user) return null;
  const count = unread.data?.unread ?? 0;

  const openItem = async (n: AppNotification) => {
    if (!n.readAt) void markRead(n.id);
    setOpen(false);
    if (n.link?.startsWith("/")) navigate({ to: n.link });
    else if (n.link) window.open(n.link, "_blank", "noopener,noreferrer");
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={count ? `Notifications, ${count} unread` : "Notifications"} className="relative size-11 rounded-xl">
          <Bell className="size-4" />
          <AnimatePresence>
            {count > 0 && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 22 }}
                className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {count > 99 ? "99+" : count}
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col border-l backdrop-blur-xl sm:max-w-sm">
        <SheetHeader className="flex-row items-center justify-between gap-2 pr-10">
          <SheetTitle>Notifications</SheetTitle>
          {count > 0 && <Button variant="ghost" size="sm" onClick={() => markAllRead()}>Mark all read</Button>}
        </SheetHeader>
        <div className="flex-1 space-y-2 overflow-y-auto px-4">
          {latest.isPending ? (
            [0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl border bg-card" />)
          ) : !latest.data?.items.length ? (
            <p className="py-10 text-center text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            latest.data.items.map((n) => (
              <button key={n.id} type="button" onClick={() => openItem(n)}
                className={cn("block w-full rounded-xl border p-3 text-left text-foreground transition-colors hover:bg-accent/50", n.readAt ? "bg-card/40" : "border-primary/40 bg-primary/5")}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold">{n.title}</p>
                  {!n.readAt && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{n.body}</p>
                <p className="mt-2 text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</p>
              </button>
            ))
          )}
        </div>
        <div className="border-t p-4">
          <Button asChild variant="outline" className="min-h-11 w-full rounded-xl" onClick={() => setOpen(false)}>
            <Link to="/notifications">All notifications & settings</Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
