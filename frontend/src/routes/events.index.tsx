import { useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import { format } from "date-fns";
import { CalendarDays, MapPin, Plus, Users } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { EVENT_TYPES, eventTypeLabel, formatFee, useEventList, type EventCard, type EventType } from "@/lib/events";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/events/")({
  head: () => ({
    meta: [
      { title: "Events — Mymensingh Student Association" },
      { name: "description", content: "Upcoming and past events of the association." },
    ],
  }),
  component: Events,
});

function Events() {
  const { user } = useAuth();
  const canCreate = user?.role === "moderator"; // plan: moderators create, admins approve
  const [type, setType] = useState<EventType | null>(null);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold sm:text-3xl">Events</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Reunions, programs and gatherings. Register in one tap.
          </p>
        </div>
        <div className="flex gap-2">
          {canCreate && (
            <Button asChild className="min-h-11 rounded-xl">
              <Link to="/events/new">
                <Plus className="size-4" /> Create event
              </Link>
            </Button>
          )}
        </div>
      </header>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by type">
        {[{ value: null, label: "All" }, ...EVENT_TYPES].map((t) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={type === t.value}
            onClick={() => setType(t.value)}
            className={cn(
              "min-h-9 rounded-full border px-3.5 text-sm transition-colors",
              type === t.value
                ? "border-brand-blue bg-brand-blue text-white"
                : "text-muted-foreground hover:border-brand-blue/50 hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Tabs defaultValue="upcoming" className="mt-6">
        <TabsList className="rounded-xl">
          <TabsTrigger value="upcoming" className="min-h-9 rounded-lg px-4">
            Upcoming
          </TabsTrigger>
          <TabsTrigger value="past" className="min-h-9 rounded-lg px-4">
            Past
          </TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming" className="mt-6">
          <EventGrid when="upcoming" type={type} />
        </TabsContent>
        <TabsContent value="past" className="mt-6">
          <EventGrid when="past" type={type} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EventGrid({ when, type }: { when: "upcoming" | "past"; type: EventType | null }) {
  const list = useEventList(when);
  const shown = list.data?.filter((e) => !type || e.type === type) ?? [];

  if (list.isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-64 animate-pulse rounded-2xl border bg-card" />
        ))}
      </div>
    );
  }
  if (list.isError) {
    return <Empty>Events couldn't be loaded. Please refresh the page.</Empty>;
  }
  if (shown.length === 0) {
    const kind = type ? `${eventTypeLabel(type).toLowerCase()} ` : "";
    return (
      <Empty>
        {when === "upcoming" ? `No upcoming ${kind}events yet. Check back soon.` : `No past ${kind}events yet.`}
      </Empty>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {shown.map((e, i) => (
        <EventCardView key={e.id} event={e} index={i} />
      ))}
    </div>
  );
}

function EventCardView({ event: e, index }: { event: EventCard; index: number }) {
  const cancelled = e.status === "cancelled";
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 6) * 0.05, type: "spring", stiffness: 240, damping: 24 }}
    >
      <Link
        to="/events/$id"
        params={{ id: String(e.id) }}
        className="card-hover block h-full overflow-hidden rounded-2xl border bg-card"
      >
        <div className="relative aspect-[16/9] bg-secondary">
          {e.coverUrl ? (
            <img src={e.coverUrl} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-muted-foreground">
              <CalendarDays className="size-8" />
            </span>
          )}
          <div className="absolute left-3 top-3 flex gap-2">
            <Badge className="rounded-full">{formatFee(e.fee)}</Badge>
            <Badge variant="secondary" className="rounded-full">
              {eventTypeLabel(e.type)}
            </Badge>
            {cancelled && (
              <Badge variant="destructive" className="rounded-full">
                Cancelled
              </Badge>
            )}
          </div>
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            {format(new Date(e.startsAt), "EEE, d MMM yyyy · h:mm a")}
          </p>
          <h2
            className={`mt-2 text-lg font-bold leading-snug ${cancelled ? "line-through opacity-70" : ""}`}
          >
            {e.title}
          </h2>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate">{e.venue}</span>
          </p>
          {e.capacity !== null && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Users className="size-3.5 shrink-0" /> {e.capacity} seats
            </p>
          )}
        </div>
      </Link>
    </motion.div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
