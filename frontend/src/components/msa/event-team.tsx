import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ClipboardCheck, Crown, HandHeart, Loader2, Settings2, ShieldCheck, Trophy, Wallet } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { avatarFor } from "@/lib/msa-data";
import { eventKeys, useTeam, type EventDetail, type MemberSummary, type Segment, type TeamMember } from "@/lib/events";
import { Button } from "@/components/ui/button";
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

/**
 * "Organising team" on the event page: conveners, then segments with their leader and members.
 * Members can volunteer for a segment. Conveners get links to the money and (sports) fixtures,
 * leaders to their segment's spending, everyone on the team to check-in.
 */
export function EventTeam({ event: e }: { event: EventDetail }) {
  const { user } = useAuth();
  const team = useTeam(e.id);
  const queryClient = useQueryClient();
  const isModerator = user?.role === "moderator";
  const mine = team.data?.myVolunteer ?? null;
  const isConvener = !!team.data?.iAmConvener;
  const onTeam = isModerator || isConvener || mine?.status === "approved";
  const isHead = mine?.status === "approved" && mine.isHead;
  const conveners = team.data?.conveners ?? [];
  const takingVolunteers = e.status === "published" && new Date(e.endsAt) > new Date();
  const segments = team.data?.segments ?? [];

  // Nothing to show to visitors until the organisers set up segments.
  if (team.isPending || (!isModerator && segments.length === 0 && conveners.length === 0)) return null;

  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.team(e.id) });
  const withdraw = async () => {
    if (!window.confirm("Withdraw your volunteer offer?")) return;
    try {
      await api(`/events/${e.id}/volunteer`, "DELETE");
      toast.success("Withdrawn");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not withdraw");
    }
    await refresh();
  };

  const mySegment = segments.find((s) => s.id === mine?.segmentId);

  return (
    <section className="rounded-3xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <HandHeart className="size-4 text-primary" /> Organising team
        </h2>
        <div className="flex flex-wrap gap-2">
          {onTeam && e.status === "published" && (
            <Button asChild size="sm" variant="outline" className="min-h-10 rounded-xl">
              <Link to="/events/$id/checkin" params={{ id: String(e.id) }}>
                <ClipboardCheck className="size-4" /> Check-in
              </Link>
            </Button>
          )}
          {isConvener && (
            <Button asChild size="sm" variant="outline" className="min-h-10 rounded-xl">
              <Link to="/events/$id/budget" params={{ id: String(e.id) }}>
                <Wallet className="size-4" /> Income & expenses
              </Link>
            </Button>
          )}
          {isConvener && e.type === "sports" && (
            <Button asChild size="sm" variant="outline" className="min-h-10 rounded-xl">
              <Link to="/events/$id/sports" params={{ id: String(e.id) }}>
                <Trophy className="size-4" /> Teams & schedule
              </Link>
            </Button>
          )}
          {isHead && (
            <Button asChild size="sm" variant="outline" className="min-h-10 rounded-xl">
              <Link to="/events/$id/budget" params={{ id: String(e.id) }}>
                <Wallet className="size-4" /> Segment expenses
              </Link>
            </Button>
          )}
          {isModerator && (
            <Button asChild size="sm" variant="outline" className="min-h-10 rounded-xl">
              <Link to="/events/$id/team" params={{ id: String(e.id) }}>
                <Settings2 className="size-4" /> Manage team
              </Link>
            </Button>
          )}
        </div>
      </div>

      {conveners.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Convener{conveners.length > 1 ? "s" : ""}
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {conveners.map((c) => (
              <PersonLink key={c.id} user={c.user} badge={<RoleBadge kind="convener" />} />
            ))}
          </ul>
        </div>
      )}

      {segments.length === 0 ? (
        isModerator && (
          <p className="mt-3 text-sm text-muted-foreground">
            No segments yet. Add them under Manage team so members can volunteer.
          </p>
        )
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {segments.map((s) => (
            <SegmentCard key={s.id} segment={s} />
          ))}
        </div>
      )}

      {/* The member's own offer, or the way to make one. */}
      {user?.role === "member" && (
        <div className="mt-4 border-t pt-4 text-sm">
          {isConvener ? (
            <p className="text-muted-foreground">
              You're a <span className="font-medium text-foreground">convener</span> of this event.
            </p>
          ) : mine?.status === "pending" ? (
            <p className="text-muted-foreground">
              You offered to help with <span className="font-medium text-foreground">{mySegment?.name}</span>.
              The organisers will get back to you.{" "}
              <button onClick={withdraw} className="font-medium text-brand-red hover:underline">
                Withdraw
              </button>
            </p>
          ) : mine?.status === "approved" ? (
            <p className="text-muted-foreground">
              You're on the team: <span className="font-medium text-foreground">{mySegment?.name}</span>
              {mine.isHead && " (leader)"}.{" "}
              {takingVolunteers && (
                <button onClick={withdraw} className="font-medium text-brand-red hover:underline">
                  Leave the team
                </button>
              )}
            </p>
          ) : takingVolunteers && segments.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted-foreground">
                {mine?.status === "rejected"
                  ? "Your last offer wasn't accepted. You can offer again."
                  : "Want to help make this event happen?"}
              </p>
              <VolunteerDialog eventId={e.id} segments={segments} onDone={refresh} />
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

function SegmentCard({ segment: s }: { segment: Segment }) {
  return (
    <div className="rounded-xl border bg-background/50 p-4">
      <p className="font-semibold">{s.name}</p>
      {s.description && <p className="mt-0.5 text-xs text-muted-foreground">{s.description}</p>}
      {s.members.filter((m) => m.status === "approved").length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">No one yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {s.members
            .filter((m) => m.status === "approved")
            .sort((a, b) => Number(b.isHead) - Number(a.isHead))
            .map((m) => (
              <MemberRow key={m.id} member={m} />
            ))}
        </ul>
      )}
    </div>
  );
}

export function MemberRow({ member: m }: { member: TeamMember }) {
  return <PersonLink user={m.user} badge={m.isHead ? <RoleBadge kind="leader" /> : undefined} />;
}

function PersonLink({ user: u, badge }: { user: MemberSummary; badge?: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 text-sm">
      <img src={u.photoUrl ?? avatarFor(u.fullName)} alt="" className="size-8 shrink-0 rounded-full border object-cover" />
      <Link
        to="/directory/$username"
        params={{ username: u.username }}
        className="min-w-0 truncate hover:text-brand-blue hover:underline"
      >
        {u.fullName}
      </Link>
      {badge}
    </li>
  );
}

export function RoleBadge({ kind }: { kind: "convener" | "leader" }) {
  return kind === "convener" ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-blue px-2 py-0.5 text-[11px] font-medium text-white">
      <ShieldCheck className="size-3" /> Convener
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-blue/10 px-2 py-0.5 text-[11px] font-medium text-brand-blue">
      <Crown className="size-3" /> Leader
    </span>
  );
}



function VolunteerDialog({
  eventId,
  segments,
  onDone,
}: {
  eventId: number;
  segments: Segment[];
  onDone: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [segmentId, setSegmentId] = useState(segments[0]!.id);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    try {
      await api(`/events/${eventId}/volunteer`, "POST", { segmentId, note });
      toast.success("Thanks for offering!", { description: "The organisers will get back to you." });
      setOpen(false);
      await onDone();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not send");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="min-h-11 rounded-xl">
          <HandHeart className="size-4" /> Volunteer
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Volunteer for this event</DialogTitle>
            <DialogDescription>Pick where you'd like to help. A moderator will confirm.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2" role="radiogroup" aria-label="Segment">
            {segments.map((s) => (
              <label
                key={s.id}
                className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-3 py-2 text-sm ${
                  segmentId === s.id ? "border-primary bg-primary/5" : ""
                }`}
              >
                <input
                  type="radio"
                  name="segment"
                  className="mt-1 accent-primary"
                  checked={segmentId === s.id}
                  onChange={() => setSegmentId(s.id)}
                />
                <span>
                  <span className="font-semibold">{s.name}</span>
                  {s.description && <span className="block text-xs text-muted-foreground">{s.description}</span>}
                </span>
              </label>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="v-note">Anything the organisers should know? (optional)</Label>
            <Textarea
              id="v-note"
              maxLength={300}
              value={note}
              onChange={(ev) => setNote(ev.target.value)}
              placeholder="e.g. I did the decoration last year."
              className="min-h-20 rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button type="submit" disabled={busy} className="min-h-11 rounded-xl">
              {busy && <Loader2 className="size-4 animate-spin" />}
              Send offer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
