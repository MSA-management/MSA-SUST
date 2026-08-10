import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { CalendarDays, MapPin, Plus, Users, Megaphone, Check } from "lucide-react";
import { useMsa } from "@/lib/msa-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/events")({
  head: () => ({
    meta: [
      { title: "Events & Announcements — Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Upcoming reunions, mentorship circles, and association announcements with RSVP and countdown.",
      },
      { property: "og:title", content: "Events & Announcements — Mymensingh Student Association" },
      {
        property: "og:description",
        content: "RSVP to upcoming association events and read the latest announcements.",
      },
    ],
  }),
  component: Events,
});

function Countdown({ date }: { date: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, new Date(date).getTime() - now);
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff / 3600000) % 24);
  const m = Math.floor((diff / 60000) % 60);
  const s = Math.floor((diff / 1000) % 60);
  return (
    <div className="grid grid-cols-4 gap-2">
      {[
        { v: d, l: "days" },
        { v: h, l: "hrs" },
        { v: m, l: "min" },
        { v: s, l: "sec" },
      ].map((u) => (
        <div key={u.l} className="rounded-xl border bg-secondary/50 py-2 text-center">
          <p className="text-lg font-bold tabular-nums">{String(u.v).padStart(2, "0")}</p>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{u.l}</p>
        </div>
      ))}
    </div>
  );
}

function Events() {
  const { events, addEvent, rsvps, toggleRsvp, isLeader, pushNotification } = useMsa();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [audience, setAudience] = useState("All Members");
  const [kind, setKind] = useState<"Event" | "Announcement">("Event");
  const [description, setDescription] = useState("");

  const publish = () => {
    if (!title.trim() || !date) {
      toast.error("Add a title and a date before publishing.");
      return;
    }
    addEvent({
      title: title.trim(),
      date: new Date(date).toISOString(),
      audience,
      kind,
      location: "Association Office, Sylhet",
      description: description.trim() || "Details to follow.",
    });
    pushNotification({ title: `New ${kind.toLowerCase()}: ${title.trim()}`, body: `Audience: ${audience}` });
    toast.success(`${kind} published`, { description: `${title.trim()} · ${audience}` });
    setOpen(false);
    setTitle("");
    setDate("");
    setDescription("");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Events & Announcements
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            RSVP, track countdowns, and stay current with association notices.
          </p>
        </div>
        <AnimatePresence>
          {isLeader && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 320, damping: 22 }}
            >
              <Button className="rounded-xl" onClick={() => setOpen(true)}>
                <Plus className="size-4" /> Create
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {events.map((e) => {
            const going = rsvps.includes(e.id);
            return (
              <motion.article
                key={e.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 240, damping: 24 }}
                className="card-hover rounded-2xl border bg-card p-6"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={e.kind === "Event" ? "default" : "secondary"} className="rounded-full">
                    {e.kind === "Event" ? (
                      <CalendarDays className="size-3" />
                    ) : (
                      <Megaphone className="size-3" />
                    )}
                    {e.kind}
                  </Badge>
                  <Badge variant="outline" className="rounded-full">
                    <Users className="size-3" /> {e.audience}
                  </Badge>
                </div>
                <h2 className="mt-3 text-xl font-bold tracking-tight">{e.title}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="size-3" /> {e.location} ·{" "}
                  {new Date(e.date).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {e.description}
                </p>
                <div className="mt-5">
                  <Countdown date={e.date} />
                </div>
                <Button
                  variant={going ? "default" : "outline"}
                  className="mt-4 w-full rounded-xl"
                  onClick={() => {
                    toggleRsvp(e.id);
                    toast(going ? "RSVP removed" : "You're going!", { description: e.title });
                  }}
                >
                  {going ? (
                    <>
                      <Check className="size-4" /> Attending
                    </>
                  ) : (
                    "RSVP"
                  )}
                </Button>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle>Create event or announcement</DialogTitle>
            <DialogDescription>
              Publishing notifies members through the notification bell.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Annual Reunion 2027"
                className="rounded-xl"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="date">Date & time</Label>
                <Input
                  id="date"
                  type="datetime-local"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Target audience</Label>
                <Select value={audience} onValueChange={setAudience}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["All Members", "Students", "Alumni", "Teachers", "Committee"].map((a) => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as "Event" | "Announcement")}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Event">Event</SelectItem>
                  <SelectItem value="Announcement">Announcement</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desc">Description</Label>
              <Textarea
                id="desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What should members know?"
                className="min-h-24 rounded-xl"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button className="rounded-xl" onClick={publish}>
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}