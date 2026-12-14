import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Crown,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { avatarFor } from "@/lib/msa-data";
import {
  EVENT_TYPES,
  eventKeys,
  eventTypeLabel,
  taka,
  useEvent,
  useTeam,
  type MemberSummary,
  type Segment,
  type TeamMember,
} from "@/lib/events";
import { RoleBadge } from "@/components/msa/event-team";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events/$id/team")({
  head: () => ({ meta: [{ title: "Organising team — Mymensingh Student Association" }] }),
  component: TeamPage,
});

/**
 * Moderators build the event's team in three steps: conveners (lead the whole event), segments,
 * then one leader and any number of general members per segment. Everyone added is notified.
 */
function TeamPage() {
  const { id } = Route.useParams();
  const eventId = Number(id);
  const { user, isLoading } = useAuth();
  const isModerator = user?.role === "moderator";
  const navigate = useNavigate();
  const event = useEvent(eventId);
  const team = useTeam(eventId);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.team(eventId) });

  useEffect(() => {
    if (!isLoading && !isModerator) navigate({ to: "/events/$id", params: { id } });
  }, [isLoading, isModerator, navigate, id]);
  if (!isModerator) return null;

  const segments = team.data?.segments ?? [];
  const conveners = team.data?.conveners ?? [];
  const pending = segments.flatMap((s) => s.members.filter((m) => m.status === "pending"));
  const type = event.data?.type ?? "other";
  const suggestions = (EVENT_TYPES.find((t) => t.value === type)?.segments ?? []).filter(
    (name) => !segments.some((s) => s.name.toLowerCase() === name.toLowerCase()),
  );

  const addConvener = (m: Found) =>
    act(() => api(`/events/${eventId}/conveners`, "POST", { userId: m.id }), `${m.fullName} is now a convener`, refresh);
  const removeConvener = (convenerId: number, name: string) => {
    if (!window.confirm(`Remove ${name} as convener?`)) return;
    void act(() => api(`/events/${eventId}/conveners/${convenerId}`, "DELETE"), "Convener removed", refresh);
  };
  const quickAdd = (name: string) =>
    act(() => api(`/events/${eventId}/segments`, "POST", { name }), `${name} added`, refresh);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6">
      <Link
        to="/events/$id"
        params={{ id }}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to event
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">Organising team</h1>
        {event.data && (
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium">{eventTypeLabel(type)}</span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{event.data?.title}</p>

      {team.isPending ? (
        <div className="mt-6 h-40 animate-pulse rounded-lg border" />
      ) : (
        <div className="mt-6 space-y-6">
          {/* Step 1: conveners */}
          <Step
            n={1}
            title="Conveners"
            help="Lead the whole event. They add income and expenses, see the money summary and can check people in."
          >
            {conveners.length === 0 ? (
              <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">No conveners yet.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {conveners.map((c) => (
                  <PersonRow key={c.id} user={c.user} badge={<RoleBadge kind="convener" />}>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-9 hover:text-brand-red"
                      aria-label={`Remove ${c.user.fullName} as convener`}
                      onClick={() => removeConvener(c.id, c.user.fullName)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </PersonRow>
                ))}
              </ul>
            )}
            <MemberSearch label="Add a convener" actionLabel="Make convener" onPick={addConvener} />
          </Step>

          {/* Step 2: segments */}
          <Step
            n={2}
            title="Segments"
            help="Split the work. Give each segment a budget share if you like."
          >
            {suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Suggested for {eventTypeLabel(type).toLowerCase()}:</span>
                {suggestions.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => quickAdd(name)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border px-3 text-xs hover:border-brand-blue hover:text-brand-blue"
                  >
                    <Plus className="size-3" /> {name}
                  </button>
                ))}
              </div>
            )}
            <SegmentForm eventId={eventId} onSaved={refresh} />
          </Step>

          {pending.length > 0 && (
            <section className="rounded-lg border border-amber-400/50 bg-amber-50/50 p-4 dark:bg-amber-500/5">
              <h2 className="text-sm font-semibold">Volunteer offers waiting ({pending.length})</h2>
              <ul className="mt-3 space-y-2">
                {pending.map((m) => (
                  <VolunteerRow key={m.id} eventId={eventId} member={m} segments={segments} onChange={refresh} showSegment />
                ))}
              </ul>
            </section>
          )}

          {/* Step 3: people per segment */}
          {segments.length > 0 && (
            <Step n={3} title="Segment leaders and members" help="One leader per segment (records its spending), plus general members.">
              <div className="space-y-4">
                {segments.map((s) => (
                  <SegmentPanel key={s.id} eventId={eventId} segment={s} segments={segments} onChange={refresh} />
                ))}
              </div>
            </Step>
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

function Step({ n, title, help, children }: { n: number; title: string; help: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border p-4 sm:p-5">
      <div className="flex gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-blue text-xs font-semibold text-white">{n}</span>
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{help}</p>
        </div>
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function PersonRow({ user: u, badge, note, children }: { user: MemberSummary; badge?: ReactNode; note?: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex flex-col gap-2 rounded-md border bg-background px-3 py-2 text-sm sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <img src={u.photoUrl ?? avatarFor(u.fullName)} alt="" className="size-8 shrink-0 rounded-full border object-cover" />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-medium">
            <span className="truncate">{u.fullName}</span>
            {badge}
          </p>
          <p className="truncate text-xs text-muted-foreground">{[u.department, u.session].filter(Boolean).join(" · ")}</p>
          {note}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-1.5">{children}</div>}
    </li>
  );
}

function SegmentPanel({
  eventId,
  segment: s,
  segments,
  onChange,
}: {
  eventId: number;
  segment: Segment;
  segments: Segment[];
  onChange: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const approved = s.members.filter((m) => m.status === "approved");
  const leader = approved.find((m) => m.isHead);
  const general = approved.filter((m) => !m.isHead);

  const remove = () => {
    if (!window.confirm(`Remove "${s.name}"? Its people leave the team; its spending lines stay without a segment.`)) return;
    void act(() => api(`/events/${eventId}/segments/${s.id}`, "DELETE"), "Segment removed", onChange);
  };
  const add = (m: Found, isHead: boolean) =>
    act(
      () => api(`/events/${eventId}/volunteers`, "POST", { segmentId: s.id, userId: m.id, isHead }),
      `${m.fullName} added${isHead ? " as leader" : ""}`,
      onChange,
    );

  if (editing) {
    return (
      <SegmentForm
        eventId={eventId}
        segment={s}
        onSaved={async () => {
          setEditing(false);
          await onChange();
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }
  return (
    <section className="rounded-lg border bg-secondary/20 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold">{s.name}</h3>
          {s.description && <p className="text-sm text-muted-foreground">{s.description}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            Budget share: {s.budget === null ? "not set" : taka(s.budget)} · {approved.length} {approved.length === 1 ? "person" : "people"}
          </p>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" className="size-10" aria-label={`Edit ${s.name}`} onClick={() => setEditing(true)}>
            <Pencil className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="size-10 hover:text-brand-red" aria-label={`Remove ${s.name}`} onClick={remove}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Crown className="size-3.5" /> Leader
          </p>
          {leader ? (
            <ul>
              <VolunteerRow eventId={eventId} member={leader} segments={segments} onChange={onChange} />
            </ul>
          ) : (
            <MemberSearch label={`Leader of ${s.name}`} actionLabel="Make leader" compact onPick={(m) => add(m, true)} />
          )}
        </div>
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Users className="size-3.5" /> General members ({general.length})
          </p>
          {general.length > 0 && (
            <ul className="mb-2 space-y-2">
              {general.map((m) => (
                <VolunteerRow key={m.id} eventId={eventId} member={m} segments={segments} onChange={onChange} />
              ))}
            </ul>
          )}
          <MemberSearch label={`Add a member to ${s.name}`} actionLabel="Add" compact onPick={(m) => add(m, false)} />
        </div>
      </div>
    </section>
  );
}

function VolunteerRow({
  eventId,
  member: m,
  segments,
  onChange,
  showSegment,
}: {
  eventId: number;
  member: TeamMember;
  segments: Segment[];
  onChange: () => Promise<unknown>;
  showSegment?: boolean;
}) {
  const patch = (body: object, success: string) =>
    act(() => api(`/events/${eventId}/volunteers/${m.id}`, "PATCH", body), success, onChange);
  const remove = () => {
    if (!window.confirm(`Remove ${m.user.fullName} from the team?`)) return;
    void act(() => api(`/events/${eventId}/volunteers/${m.id}`, "DELETE"), "Removed", onChange);
  };

  return (
    <PersonRow
      user={m.user}
      badge={m.isHead ? <RoleBadge kind="leader" /> : undefined}
      note={
        <>
          {showSegment && (
            <p className="text-xs text-muted-foreground">wants {segments.find((s) => s.id === m.segmentId)?.name}</p>
          )}
          {m.note && <p className="mt-0.5 text-xs italic text-muted-foreground">“{m.note}”</p>}
        </>
      }
    >
      {m.status === "pending" ? (
        <>
          <Button size="sm" className="min-h-9 rounded-md" onClick={() => patch({ status: "approved" }, "Accepted")}>
            <Check className="size-4" /> Accept
          </Button>
          <Button size="sm" variant="outline" className="min-h-9 rounded-md" onClick={() => patch({ status: "rejected" }, "Declined")}>
            <X className="size-4" /> Decline
          </Button>
        </>
      ) : (
        <>
          <select
            aria-label={`Move ${m.user.fullName} to segment`}
            value={m.segmentId}
            onChange={(e) => patch({ segmentId: Number(e.target.value) }, "Moved")}
            className="h-9 max-w-32 rounded-md border border-input bg-background px-2 text-xs"
          >
            {segments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <Button
            size="icon"
            variant="outline"
            className={cn("size-9 rounded-md", m.isHead && "text-brand-blue")}
            aria-label={m.isHead ? `Make ${m.user.fullName} a general member` : `Make ${m.user.fullName} leader`}
            title={m.isHead ? "Make general member" : "Make leader"}
            onClick={() => patch({ isHead: !m.isHead }, m.isHead ? "Now a general member" : "Made leader")}
          >
            <Crown className="size-4" />
          </Button>
          <Button size="icon" variant="ghost" className="size-9 hover:text-brand-red" aria-label={`Remove ${m.user.fullName}`} onClick={remove}>
            <Trash2 className="size-4" />
          </Button>
        </>
      )}
    </PersonRow>
  );
}

function SegmentForm({
  eventId,
  segment,
  onSaved,
  onCancel,
}: {
  eventId: number;
  segment?: Segment;
  onSaved: () => Promise<unknown>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(segment?.name ?? "");
  const [description, setDescription] = useState(segment?.description ?? "");
  const [budget, setBudget] = useState(segment?.budget?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const body = { name, description, budget: budget === "" ? null : Number(budget) };
      if (segment) await api(`/events/${eventId}/segments/${segment.id}`, "PUT", body);
      else await api(`/events/${eventId}/segments`, "POST", body);
      toast.success(segment ? "Segment saved" : "Segment added");
      if (!segment) {
        setName("");
        setDescription("");
        setBudget("");
      }
      await onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const key = segment ? `s${segment.id}` : "new";
  return (
    <form onSubmit={submit} className={cn("rounded-lg border p-4", !segment && "border-dashed")}>
      <h3 className="text-sm font-medium">{segment ? `Edit ${segment.name}` : "Add your own segment"}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1.5fr_9rem]">
        <div className="space-y-1.5">
          <Label htmlFor={`${key}-name`}>Name</Label>
          <Input id={`${key}-name`} required minLength={2} maxLength={60} placeholder="e.g. Food" value={name} onChange={(e) => setName(e.target.value)} className="h-11" />
          {errors["name"] && <p className="text-xs text-destructive">{errors["name"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${key}-desc`}>What they do (optional)</Label>
          <Input id={`${key}-desc`} maxLength={300} placeholder="e.g. Lunch and snacks for guests" value={description} onChange={(e) => setDescription(e.target.value)} className="h-11" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${key}-budget`}>Budget share (৳)</Label>
          <Input id={`${key}-budget`} type="number" min={0} step={1} inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} className="h-11" />
          {errors["budget"] && <p className="text-xs text-destructive">{errors["budget"]}</p>}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="submit" disabled={busy} className="h-11 rounded-md">
          {busy ? <Loader2 className="size-4 animate-spin" /> : segment ? <Check className="size-4" /> : <Plus className="size-4" />}
          {segment ? "Save" : "Add segment"}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" className="h-11 rounded-md" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

type Found = { id: number; fullName: string; session: string | null; department: string | null };

/** Search members by name and pick one. */
function MemberSearch({
  label,
  actionLabel,
  compact,
  onPick,
}: {
  label: string;
  actionLabel: string;
  compact?: boolean;
  onPick: (m: Found) => Promise<unknown>;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Found[]>([]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      api<Found[]>(`/committee/member-search?q=${encodeURIComponent(q.trim())}`)
        .then(setResults)
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <div className="relative">
        {compact ? (
          <UserPlus className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        ) : (
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        )}
        <Input
          aria-label={label}
          placeholder={compact ? "Search a member by name" : `${label}: search by name`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={cn("pl-9", compact ? "h-10" : "h-11")}
        />
      </div>
      {results.length > 0 && (
        <ul className="mt-1.5 divide-y rounded-md border bg-background">
          {results.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 truncate">
                {m.fullName}
                <span className="text-xs text-muted-foreground"> · {[m.department, m.session].filter(Boolean).join(" · ")}</span>
              </span>
              <Button
                size="sm"
                variant="outline"
                className="min-h-9 shrink-0 rounded-md"
                onClick={async () => {
                  await onPick(m);
                  setQ("");
                }}
              >
                <Plus className="size-4" /> {actionLabel}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
