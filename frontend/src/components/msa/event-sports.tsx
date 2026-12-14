import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { CalendarClock, Flag, Loader2, MapPin, Settings2, Trophy } from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { eventKeys, standings, useSports, type EventDetail, type Match, type Sports, type SportTeam } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Sports events: points table, match schedule and teams, for everyone who can see the event. */
export function EventSports({ event: e }: { event: EventDetail }) {
  const sports = useSports(e.id, e.type === "sports");
  const s = sports.data;
  if (e.type !== "sports" || !s) return null;
  if (!s.canEdit && s.teams.length === 0 && !s.canApply && !s.myApplication) return null;

  return (
    <section className="rounded-3xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Trophy className="size-4 text-primary" /> Teams & matches
        </h2>
        {s.canEdit && (
          <Button asChild size="sm" variant="outline" className="min-h-10 rounded-xl">
            <Link to="/events/$id/sports" params={{ id: String(e.id) }}>
              <Settings2 className="size-4" /> Manage
            </Link>
          </Button>
        )}
      </div>

      <ApplyPanel eventId={e.id} sports={s} />

      {s.teams.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {s.canEdit ? "No teams yet. Approve applications or add teams under Manage." : "No teams yet."}
        </p>
      ) : (
        <div className="mt-4 space-y-6">
          {s.matches.some((m) => m.homeScore !== null) && <Standings teams={s.teams} matches={s.matches} />}
          {s.matches.length > 0 && <Schedule teams={s.teams} matches={s.matches} />}
          <TeamsGrid teams={s.teams} />
        </div>
      )}
    </section>
  );
}

export function Standings({ teams, matches, title = true }: { teams: SportTeam[]; matches: Match[]; title?: boolean }) {
  const rows = standings(teams, matches);
  return (
    <div>
      {title && <h3 className="mb-2 text-sm font-semibold">Points table</h3>}
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full min-w-[26rem] text-sm">
          <thead className="bg-secondary/50 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">#</th>
              <th className="px-3 py-2 text-left font-medium">Team</th>
              {["P", "W", "D", "L", "GD", "Pts"].map((h) => (
                <th key={h} className="px-2 py-2 text-right font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className="border-t">
                <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                <td className="px-3 py-2 font-medium">{r.name}</td>
                <td className="px-2 py-2 text-right tabular-nums">{r.played}</td>
                <td className="px-2 py-2 text-right tabular-nums">{r.won}</td>
                <td className="px-2 py-2 text-right tabular-nums">{r.drawn}</td>
                <td className="px-2 py-2 text-right tabular-nums">{r.lost}</td>
                <td className="px-2 py-2 text-right tabular-nums">{r.for - r.against}</td>
                <td className="px-2 py-2 text-right font-semibold tabular-nums">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Matches grouped by round, in schedule order. */
export function groupByRound(matches: Match[]) {
  const groups = new Map<string, Match[]>();
  for (const m of matches) {
    const key = m.round ?? "Matches";
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.entries()];
}

export function Schedule({ teams, matches }: { teams: SportTeam[]; matches: Match[] }) {
  const name = (id: number) => teams.find((t) => t.id === id)?.name ?? "—";
  return (
    <div>
      <h3 className="text-sm font-semibold">Schedule</h3>
      <div className="mt-2 space-y-4">
        {groupByRound(matches).map(([round, list]) => (
          <div key={round}>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{round}</p>
            <ul className="mt-1.5 space-y-1.5">
              {list.map((m) => (
                <li key={m.id} className="rounded-xl border bg-background/50 px-3 py-2 text-sm">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <span className={cn("truncate text-right font-medium", winner(m) === "away" && "text-muted-foreground")}>
                      {name(m.homeTeamId)}
                    </span>
                    <span
                      className={cn(
                        "min-w-14 rounded-md px-2 py-0.5 text-center text-sm tabular-nums",
                        m.homeScore === null ? "text-xs text-muted-foreground" : "bg-secondary font-semibold",
                      )}
                    >
                      {m.homeScore === null ? "vs" : `${m.homeScore} – ${m.awayScore}`}
                    </span>
                    <span className={cn("truncate font-medium", winner(m) === "home" && "text-muted-foreground")}>
                      {name(m.awayTeamId)}
                    </span>
                  </div>
                  {(m.startsAt || m.place) && (
                    <p className="mt-1 flex flex-wrap justify-center gap-x-3 text-xs text-muted-foreground">
                      {m.startsAt && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="size-3" /> {format(new Date(m.startsAt), "d MMM, h:mm a")}
                        </span>
                      )}
                      {m.place && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" /> {m.place}
                        </span>
                      )}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function winner(m: Match) {
  if (m.homeScore === null || m.awayScore === null || m.homeScore === m.awayScore) return null;
  return m.homeScore > m.awayScore ? "home" : "away";
}

function TeamsGrid({ teams }: { teams: SportTeam[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">Teams</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {teams.map((t) => (
          <div key={t.id} className="rounded-xl border bg-background/50 p-3">
            <p className="font-semibold">
              {t.name}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                · {t.players.length} player{t.players.length === 1 ? "" : "s"}
              </span>
            </p>
            {t.captain && <p className="text-xs text-muted-foreground">Captain: {t.captain}</p>}
            {t.players.length > 0 && (
              <p className="mt-1 text-sm text-muted-foreground">{t.players.map((p) => p.name).join(", ")}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** A member's own team application: its state, or the way to make one. */
function ApplyPanel({ eventId, sports: s }: { eventId: number; sports: Sports }) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.sports(eventId) });
  const mine = s.myApplication;
  if (!mine && !s.canApply) return null;

  const withdraw = async () => {
    if (!window.confirm("Withdraw your team application?")) return;
    try {
      await api(`/events/${eventId}/sports/applications/mine`, "DELETE");
      toast.success("Application withdrawn");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not withdraw");
    }
    await refresh();
  };

  return (
    <div className="mt-4 rounded-xl border border-brand-blue/30 bg-brand-blue/5 p-4 text-sm">
      {mine?.status === "pending" ? (
        <p>
          You applied with <span className="font-semibold">{mine.teamName}</span>. The conveners will get back to you.{" "}
          <button onClick={withdraw} className="font-medium text-brand-red hover:underline">
            Withdraw
          </button>
        </p>
      ) : mine?.status === "approved" ? (
        <p>
          <span className="font-semibold">{mine.teamName}</span> is in, with you as captain. The conveners add the players.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">
            {mine?.status === "rejected"
              ? `“${mine.teamName}” was not accepted${mine.reason ? `: ${mine.reason}` : "."} You can apply again.`
              : "Want to play? Enter a team; the conveners approve it and add your players."}
          </p>
          <ApplyDialog eventId={eventId} onDone={refresh} />
        </div>
      )}
    </div>
  );
}

function ApplyDialog({ eventId, onDone }: { eventId: number; onDone: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await api(`/events/${eventId}/sports/applications`, "POST", { teamName, note });
      toast.success("Application sent", { description: "The conveners will review it." });
      setOpen(false);
      await onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not send");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="min-h-11 rounded-xl">
          <Flag className="size-4" /> Apply with a team
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Apply with a team</DialogTitle>
            <DialogDescription>
              You'll be the captain. Once a convener approves, the team is added and the conveners add your players.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="ta-name">Team name</Label>
            <Input id="ta-name" required maxLength={40} placeholder="e.g. CSE Tigers" value={teamName} onChange={(ev) => setTeamName(ev.target.value)} className="h-11 rounded-xl" />
            {errors["teamName"] && <p className="text-xs text-destructive">{errors["teamName"]}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ta-note">Players and notes (optional)</Label>
            <Textarea id="ta-note" maxLength={500} placeholder="e.g. Rafi, Nayeem, Sabbir, Tanim, Joy" value={note} onChange={(ev) => setNote(ev.target.value)} className="min-h-20 rounded-xl" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button type="submit" disabled={busy} className="min-h-11 rounded-xl">
              {busy && <Loader2 className="size-4 animate-spin" />}
              Send application
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
