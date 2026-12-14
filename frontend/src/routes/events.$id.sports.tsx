import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import {
  eventKeys,
  fromLocalInput,
  toLocalInput,
  useEvent,
  useSports,
  type Match,
  type Sports,
  type SportTeam,
  type TeamApplication,
} from "@/lib/events";
import { groupByRound, Standings } from "@/components/msa/event-sports";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events/$id/sports")({
  head: () => ({ meta: [{ title: "Teams & schedule — Mymensingh Student Association" }] }),
  component: SportsPage,
});

const selectClass = "h-10 w-full rounded-md border border-input bg-background px-2 text-sm";

/** Conveners (and moderators) of a sports event: make teams, put players in, plan matches, enter scores. */
function SportsPage() {
  const { id } = Route.useParams();
  const eventId = Number(id);
  const event = useEvent(eventId);
  const sports = useSports(eventId);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.sports(eventId) });
  const s = sports.data;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6">
      <Link
        to="/events/$id"
        params={{ id }}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Teams & schedule</h1>
      <p className="mt-1 text-sm text-muted-foreground">{event.data?.title}</p>

      {sports.isPending ? (
        <div className="mt-6 h-40 animate-pulse rounded-lg border" />
      ) : !s || !s.canEdit || event.data?.type !== "sports" ? (
        <p className="mt-6 rounded-lg border p-6 text-sm text-muted-foreground">
          Only the conveners of this sports event can manage its teams and matches.
        </p>
      ) : (
        <div className="mt-6 space-y-6">
          {s.applications.length > 0 && <ApplicationsCard eventId={eventId} sports={s} onChange={refresh} />}
          <TeamsCard eventId={eventId} sports={s} onChange={refresh} />
          {s.teams.length >= 2 && <ScheduleCard eventId={eventId} sports={s} venue={event.data.venue} onChange={refresh} />}
          {s.matches.some((m) => m.homeScore !== null) && (
            <Card title="Points table" help="Win 3, draw 1. Updates as you enter scores.">
              <Standings teams={s.teams} matches={s.matches} title={false} />
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

async function act(action: () => Promise<unknown>, success: string, after: () => Promise<unknown>) {
  try {
    await action();
    toast.success(success);
  } catch (err) {
    toast.error(err instanceof ApiError ? err.message : "Something went wrong");
  }
  await after();
}

function Card({ title, help, actions, children }: { title: string; help?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          {help && <p className="text-sm text-muted-foreground">{help}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

// ---------- Teams ----------

function TeamsCard({ eventId, sports: s, onChange }: { eventId: number; sports: Sports; onChange: () => Promise<unknown> }) {
  const [count, setCount] = useState(String(Math.max(2, s.teams.length || 4)));
  const [newTeam, setNewTeam] = useState("");
  const base = `/events/${eventId}/sports`;

  const setup = (e: FormEvent) => {
    e.preventDefault();
    void act(() => api(`${base}/teams/setup`, "POST", { count: Number(count) }), "Teams created", onChange);
  };
  const addTeam = (e: FormEvent) => {
    e.preventDefault();
    void act(() => api(`${base}/teams`, "POST", { name: newTeam }), `${newTeam} added`, async () => {
      setNewTeam("");
      await onChange();
    });
  };
  const players = s.canAddPlayers;
  const shuffle = () =>
    act(() => api(`${base}/shuffle`, "POST"), `${s.unassigned.length} registrants shared out`, onChange);

  if (s.teams.length === 0) {
    return (
      <Card title="1. Make teams" help="How many teams will play? You can rename them and add more later.">
        <form onSubmit={setup} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="team-count">Number of teams</Label>
            <Input id="team-count" type="number" min={2} max={32} required value={count} onChange={(e) => setCount(e.target.value)} className="h-11 w-32" />
          </div>
          <Button type="submit" className="h-11 rounded-md">
            <Sparkles className="size-4" /> Create teams
          </Button>
        </form>
      </Card>
    );
  }

  return (
    <Card
      title="1. Teams and players"
      help={`${s.teams.length} teams · ${s.teams.reduce((n, t) => n + t.players.length, 0)} players${
        players ? "" : " · only the conveners add players"
      }`}
      actions={
        players &&
        s.unassigned.length > 0 && (
          <Button variant="outline" className="min-h-10 rounded-md" onClick={shuffle}>
            <Shuffle className="size-4" /> Share {s.unassigned.length} registrant{s.unassigned.length === 1 ? "" : "s"} into teams
          </Button>
        )
      }
    >
      <div className="grid gap-3 md:grid-cols-2">
        {s.teams.map((t) => (
          <TeamPanel key={t.id} eventId={eventId} team={t} unassigned={s.unassigned} canAddPlayers={players} onChange={onChange} />
        ))}
      </div>
      <form onSubmit={addTeam} className="mt-3 flex gap-2">
        <Input aria-label="New team name" placeholder="Another team, e.g. CSE Tigers" maxLength={40} required value={newTeam} onChange={(e) => setNewTeam(e.target.value)} className="h-10 max-w-xs" />
        <Button type="submit" variant="outline" className="h-10 rounded-md">
          <Plus className="size-4" /> Add team
        </Button>
      </form>
    </Card>
  );
}

function TeamPanel({
  eventId,
  team: t,
  unassigned,
  canAddPlayers,
  onChange,
}: {
  eventId: number;
  team: SportTeam;
  unassigned: Sports["unassigned"];
  canAddPlayers: boolean;
  onChange: () => Promise<unknown>;
}) {
  const base = `/events/${eventId}/sports`;
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(t.name);
  const [pick, setPick] = useState("");
  const [typed, setTyped] = useState("");

  const rename = (e: FormEvent) => {
    e.preventDefault();
    void act(() => api(`${base}/teams/${t.id}`, "PUT", { name }), "Renamed", async () => {
      setRenaming(false);
      await onChange();
    });
  };
  const remove = () => {
    if (!window.confirm(`Remove ${t.name}? Its players and matches go too.`)) return;
    void act(() => api(`${base}/teams/${t.id}`, "DELETE"), `${t.name} removed`, onChange);
  };
  const addPlayer = (e: FormEvent) => {
    e.preventDefault();
    const body = pick ? { userId: Number(pick) } : { name: typed };
    void act(() => api(`${base}/teams/${t.id}/players`, "POST", body), "Player added", async () => {
      setPick("");
      setTyped("");
      await onChange();
    });
  };
  const removePlayer = (playerId: number) =>
    act(() => api(`${base}/players/${playerId}`, "DELETE"), "Player removed", onChange);

  return (
    <div className="rounded-lg border bg-secondary/20 p-3">
      <div className="flex items-center justify-between gap-2">
        {renaming ? (
          <form onSubmit={rename} className="flex flex-1 gap-1.5">
            <Input aria-label="Team name" autoFocus maxLength={40} required value={name} onChange={(e) => setName(e.target.value)} className="h-9" />
            <Button type="submit" size="icon" className="size-9" aria-label="Save name">
              <Check className="size-4" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-9" aria-label="Cancel" onClick={() => setRenaming(false)}>
              <X className="size-4" />
            </Button>
          </form>
        ) : (
          <>
            <p className="font-semibold">
              {t.name} <span className="text-xs font-normal text-muted-foreground">· {t.players.length}</span>
            </p>
            <div className="flex">
              <Button size="icon" variant="ghost" className="size-9" aria-label={`Rename ${t.name}`} onClick={() => setRenaming(true)}>
                <Pencil className="size-4" />
              </Button>
              <Button size="icon" variant="ghost" className="size-9 hover:text-brand-red" aria-label={`Remove ${t.name}`} onClick={remove}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </>
        )}
      </div>

      {t.players.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {t.players.map((p) => (
            <li key={p.id} className="inline-flex items-center gap-1 rounded-full border bg-background py-0.5 pl-2.5 pr-1 text-xs">
              {p.name}
              {canAddPlayers && (
              <button
                type="button"
                aria-label={`Remove ${p.name}`}
                onClick={() => removePlayer(p.id)}
                className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-brand-red"
              >
                <X className="size-3" />
              </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {t.captain && <p className="mt-1 text-xs text-muted-foreground">Captain: {t.captain}</p>}
      {canAddPlayers && (
      <form onSubmit={addPlayer} className="mt-3 flex flex-col gap-1.5 sm:flex-row">
        {unassigned.length > 0 && (
          <select aria-label={`Registrant to add to ${t.name}`} value={pick} onChange={(e) => setPick(e.target.value)} className={cn(selectClass, "sm:w-40")}>
            <option value="">Registrant…</option>
            {unassigned.map((u) => (
              <option key={u.userId} value={u.userId}>
                {u.fullName}
              </option>
            ))}
          </select>
        )}
        {!pick && (
          <Input aria-label={`Player name for ${t.name}`} placeholder={unassigned.length ? "or type a name" : "Player name"} maxLength={60} value={typed} onChange={(e) => setTyped(e.target.value)} className="h-10 flex-1" />
        )}
        <Button type="submit" variant="outline" className="h-10 rounded-md" disabled={!pick && !typed.trim()}>
          <Plus className="size-4" /> Add
        </Button>
      </form>
      )}
    </div>
  );
}

// ---------- Applications ----------

function ApplicationsCard({ eventId, sports: s, onChange }: { eventId: number; sports: Sports; onChange: () => Promise<unknown> }) {
  const waiting = s.applications.filter((a) => a.status === "pending");
  const answered = s.applications.filter((a) => a.status !== "pending");
  return (
    <Card
      title={`Team applications${waiting.length ? ` (${waiting.length} waiting)` : ""}`}
      help="Students apply with a team while registration is open. Approving adds the team, with the applicant as captain."
    >
      {waiting.length === 0 ? (
        <p className="text-sm text-muted-foreground">No applications waiting.</p>
      ) : (
        <ul className="space-y-2">
          {waiting.map((a) => (
            <ApplicationRow key={a.id} eventId={eventId} application={a} onChange={onChange} />
          ))}
        </ul>
      )}
      {answered.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-muted-foreground">Answered ({answered.length})</summary>
          <ul className="mt-2 space-y-1">
            {answered.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-x-2">
                <span className="font-medium">{a.teamName}</span>
                <span className="text-muted-foreground">by {a.user.fullName}</span>
                <span className={a.status === "approved" ? "text-emerald-600 dark:text-emerald-400" : "text-brand-red"}>
                  {a.status === "approved" ? "Approved" : `Declined${a.reason ? `: ${a.reason}` : ""}`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

function ApplicationRow({ eventId, application: a, onChange }: { eventId: number; application: TeamApplication; onChange: () => Promise<unknown> }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const decide = (approve: boolean) =>
    act(
      () => api(`/events/${eventId}/sports/applications/${a.id}`, "PATCH", { approve, reason }),
      approve ? `${a.teamName} added` : "Application declined",
      onChange,
    );

  return (
    <li className="rounded-md border bg-background px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{a.teamName}</p>
          <p className="text-xs text-muted-foreground">
            Captain: {a.user.fullName} · {format(new Date(a.createdAt), "d MMM, h:mm a")}
          </p>
          {a.note && <p className="mt-1 whitespace-pre-line text-xs italic text-muted-foreground">“{a.note}”</p>}
        </div>
        {!declining && (
          <div className="flex gap-1.5">
            <Button size="sm" className="min-h-9 rounded-md" onClick={() => decide(true)}>
              <Check className="size-4" /> Approve
            </Button>
            <Button size="sm" variant="outline" className="min-h-9 rounded-md" onClick={() => setDeclining(true)}>
              <X className="size-4" /> Decline
            </Button>
          </div>
        )}
      </div>
      {declining && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void decide(false);
          }}
          className="mt-2 flex flex-col gap-2 sm:flex-row"
        >
          <Input aria-label="Reason (optional)" placeholder="Reason (optional), e.g. Too many teams" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} className="h-9 flex-1" />
          <Button type="submit" size="sm" variant="destructive" className="min-h-9 rounded-md">
            Decline
          </Button>
          <Button type="button" size="sm" variant="ghost" className="min-h-9 rounded-md" onClick={() => setDeclining(false)}>
            Cancel
          </Button>
        </form>
      )}
    </li>
  );
}

// ---------- Schedule ----------

function ScheduleCard({
  eventId,
  sports: s,
  venue,
  onChange,
}: {
  eventId: number;
  sports: Sports;
  venue: string;
  onChange: () => Promise<unknown>;
}) {
  const base = `/events/${eventId}/sports`;
  const [adding, setAdding] = useState(false);
  const generate = () =>
    act(() => api(`${base}/matches/round-robin`, "POST"), "Round-robin schedule created", onChange);
  const clear = () => {
    if (!window.confirm("Delete every match and score in the schedule?")) return;
    void act(() => api(`${base}/matches`, "DELETE"), "Schedule cleared", onChange);
  };

  if (!s.scheduleOpen && s.matches.length === 0) {
    return (
      <Card title="2. Match schedule">
        <p className="flex items-start gap-2 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" />
          The schedule opens once registration closes, so every team is final. It closes at the registration
          deadline, when the event is full, or when a moderator closes it from the event page.
        </p>
      </Card>
    );
  }
  return (
    <Card
      title="2. Match schedule"
      help="Generate a round-robin (every team meets every other once) or add matches yourself. Fill in scores after each match."
      actions={
        <>
          {!s.scheduleOpen ? null : s.matches.length === 0 ? (
            <Button className="min-h-10 rounded-md" onClick={generate}>
              <Sparkles className="size-4" /> Generate round-robin
            </Button>
          ) : (
            <Button variant="outline" className="min-h-10 rounded-md text-brand-red" onClick={clear}>
              <Trash2 className="size-4" /> Clear schedule
            </Button>
          )}
          {!adding && s.scheduleOpen && (
            <Button variant="outline" className="min-h-10 rounded-md" onClick={() => setAdding(true)}>
              <Plus className="size-4" /> Add match
            </Button>
          )}
        </>
      }
    >
      {adding && (
        <MatchForm
          eventId={eventId}
          teams={s.teams}
          defaultPlace={venue}
          onDone={async () => {
            setAdding(false);
            await onChange();
          }}
          onCancel={() => setAdding(false)}
        />
      )}
      {s.matches.length === 0 ? (
        !adding && <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No matches yet.</p>
      ) : (
        <div className="space-y-4">
          {groupByRound(s.matches).map(([round, list]) => (
            <div key={round}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{round}</p>
              <ul className="mt-1.5 space-y-1.5">
                {list.map((m) => (
                  <MatchRow key={m.id} eventId={eventId} match={m} teams={s.teams} onChange={onChange} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function MatchRow({ eventId, match: m, teams, onChange }: { eventId: number; match: Match; teams: SportTeam[]; onChange: () => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const [home, setHome] = useState(m.homeScore?.toString() ?? "");
  const [away, setAway] = useState(m.awayScore?.toString() ?? "");
  const name = (id: number) => teams.find((t) => t.id === id)?.name ?? "—";
  const url = `/events/${eventId}/sports/matches/${m.id}`;

  const saveScore = (e: FormEvent) => {
    e.preventDefault();
    const both = home !== "" && away !== "";
    void act(
      () =>
        api(url, "PUT", {
          ...matchBody(m),
          homeScore: both ? Number(home) : null,
          awayScore: both ? Number(away) : null,
        }),
      both ? "Score saved" : "Score cleared",
      onChange,
    );
  };
  const remove = () => {
    if (!window.confirm(`Delete ${name(m.homeTeamId)} vs ${name(m.awayTeamId)}?`)) return;
    void act(() => api(url, "DELETE"), "Match deleted", onChange);
  };

  if (editing) {
    return (
      <li>
        <MatchForm
          eventId={eventId}
          teams={teams}
          match={m}
          onDone={async () => {
            setEditing(false);
            await onChange();
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }
  const scoreInput = "h-9 w-14 px-1 text-center tabular-nums";
  return (
    <li className="rounded-md border bg-background px-3 py-2 text-sm">
      <form onSubmit={saveScore} className="flex flex-wrap items-center gap-2">
        <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2">
          <span className="truncate text-right font-medium">{name(m.homeTeamId)}</span>
          <span className="flex items-center gap-1">
            <Input aria-label={`${name(m.homeTeamId)} score`} type="number" min={0} max={999} inputMode="numeric" value={home} onChange={(e) => setHome(e.target.value)} className={scoreInput} />
            <span className="text-muted-foreground">–</span>
            <Input aria-label={`${name(m.awayTeamId)} score`} type="number" min={0} max={999} inputMode="numeric" value={away} onChange={(e) => setAway(e.target.value)} className={scoreInput} />
          </span>
          <span className="truncate font-medium">{name(m.awayTeamId)}</span>
        </div>
        <div className="flex">
          <Button type="submit" size="icon" variant="ghost" className="size-9" aria-label="Save score" title="Save score">
            <Check className="size-4" />
          </Button>
          <Button type="button" size="icon" variant="ghost" className="size-9" aria-label="Edit match" title="Edit time and place" onClick={() => setEditing(true)}>
            <Pencil className="size-4" />
          </Button>
          <Button type="button" size="icon" variant="ghost" className="size-9 hover:text-brand-red" aria-label="Delete match" onClick={remove}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      </form>
      {(m.startsAt || m.place) && (
        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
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
  );
}

const matchBody = (m: Match) => ({
  round: m.round ?? "",
  homeTeamId: m.homeTeamId,
  awayTeamId: m.awayTeamId,
  startsAt: m.startsAt,
  place: m.place ?? "",
  homeScore: m.homeScore,
  awayScore: m.awayScore,
});

function MatchForm({
  eventId,
  teams,
  match,
  defaultPlace,
  onDone,
  onCancel,
}: {
  eventId: number;
  teams: SportTeam[];
  match?: Match;
  defaultPlace?: string;
  onDone: () => Promise<unknown>;
  onCancel: () => void;
}) {
  const [round, setRound] = useState(match?.round ?? "");
  const [homeTeamId, setHome] = useState(String(match?.homeTeamId ?? teams[0]!.id));
  const [awayTeamId, setAway] = useState(String(match?.awayTeamId ?? teams[1]!.id));
  const [startsAt, setStartsAt] = useState(toLocalInput(match?.startsAt ?? null));
  const [place, setPlace] = useState(match?.place ?? defaultPlace ?? "");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const key = match ? `m${match.id}` : "m-new";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const body = {
      round,
      homeTeamId: Number(homeTeamId),
      awayTeamId: Number(awayTeamId),
      startsAt: fromLocalInput(startsAt),
      place,
      homeScore: match?.homeScore ?? null,
      awayScore: match?.awayScore ?? null,
    };
    try {
      if (match) await api(`/events/${eventId}/sports/matches/${match.id}`, "PUT", body);
      else await api(`/events/${eventId}/sports/matches`, "POST", body);
      toast.success(match ? "Match saved" : "Match added");
      await onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-3 rounded-md border border-dashed p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${key}-home`}>Team A</Label>
          <select id={`${key}-home`} value={homeTeamId} onChange={(e) => setHome(e.target.value)} className={selectClass}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${key}-away`}>Team B</Label>
          <select id={`${key}-away`} value={awayTeamId} onChange={(e) => setAway(e.target.value)} className={selectClass}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {errors["awayTeamId"] && <p className="text-xs text-destructive">{errors["awayTeamId"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${key}-round`}>Round (optional)</Label>
          <Input id={`${key}-round`} maxLength={40} placeholder="e.g. Group A, Semi-final" value={round} onChange={(e) => setRound(e.target.value)} className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${key}-time`}>Time (optional)</Label>
          <Input id={`${key}-time`} type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="h-10" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`${key}-place`}>Place (optional)</Label>
          <Input id={`${key}-place`} maxLength={100} placeholder="e.g. Court 1" value={place} onChange={(e) => setPlace(e.target.value)} className="h-10" />
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="submit" disabled={busy} className="h-10 rounded-md">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          {match ? "Save match" : "Add match"}
        </Button>
        <Button type="button" variant="outline" className="h-10 rounded-md" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
