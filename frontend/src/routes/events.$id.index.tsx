import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import {
  Trash2,
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  HandHeart,
  Clock,
  Hourglass,
  Loader2,
  Lock,
  LockOpen,
  MapPin,
  Megaphone,
  Pencil,
  Share2,
  Ticket,
  Trophy,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  CLOSED_TEXT,
  eventKeys,
  eventTypeLabel,
  formatFee,
  formatWhen,
  shareUrl,
  useEvent,
  type EventDetail,
} from "@/lib/events";
import { Countdown } from "@/components/msa/countdown";
import { ApprovalActions } from "@/components/msa/approval-actions";
import { EventTeam } from "@/components/msa/event-team";
import { EventMoney } from "@/components/msa/event-money";
import { EventSports } from "@/components/msa/event-sports";
import { EventDiscussion } from "@/components/msa/event-discussion";
import { EventFeedback, EventRecap, isOver } from "@/components/msa/event-afterwards";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/events/$id/")({
  head: () => ({ meta: [{ title: "Event — Mymensingh Student Association" }] }),
  component: EventPage,
});

function EventPage() {
  const { id } = Route.useParams();
  const eventId = Number(id);
  const event = useEvent(eventId);

  if (event.isPending) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="aspect-[16/7] animate-pulse rounded-3xl border bg-card" />
      </div>
    );
  }
  if (event.isError) {
    const notFound = event.error instanceof ApiError && event.error.status === 404;
    return (
      <div className="mx-auto max-w-xl px-4 text-center sm:px-6">
        <h1 className="text-2xl font-bold">
          {notFound ? "Event not found" : "Couldn't load the event"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {notFound
            ? "It may have been removed or isn't published yet."
            : "Please refresh the page."}
        </p>
        <Button asChild variant="outline" className="mt-6 min-h-11 rounded-xl">
          <Link to="/events">Back to events</Link>
        </Button>
      </div>
    );
  }
  return <EventView event={event.data} />;
}

function EventView({ event: e }: { event: EventDetail }) {
  const { user, isAdmin } = useAuth();
  const isEventModerator = user?.role === "moderator";
  const isMember = user?.role !== "moderator" && user?.role !== "admin"; // visitors too
  const upcoming = new Date(e.startsAt) > new Date();
  const cancelled = e.status === "cancelled";

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/events"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> All events
        </Link>
      </div>

      <StaffBanners event={e} isAdmin={isAdmin} />

      <motion.article
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 24 }}
        className="mt-2 overflow-hidden rounded-3xl border bg-card"
      >
        <div className="relative aspect-[16/7] bg-secondary">
          {e.coverUrl ? (
            <img src={e.coverUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-muted-foreground">
              <CalendarDays className="size-10" />
            </span>
          )}
          {cancelled && (
            <div className="absolute inset-0 grid place-items-center bg-background/70">
              <Badge variant="destructive" className="rounded-full px-4 py-1.5 text-sm">
                This event was cancelled
              </Badge>
            </div>
          )}
        </div>

        <div className="p-6 sm:p-8">
          <p className="mb-2">
            <span className="rounded-full bg-brand-blue/10 px-2.5 py-1 text-xs font-medium text-brand-blue">
              {eventTypeLabel(e.type)}
            </span>
          </p>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight sm:text-3xl">
              {e.title}
            </h1>
            <ShareButton event={e} />
          </div>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <Fact icon={<CalendarDays className="size-4" />}>
              {formatWhen(e.startsAt, e.endsAt)}
            </Fact>
            <Fact icon={<MapPin className="size-4" />}>{e.venue}</Fact>
            <Fact icon={<Ticket className="size-4" />}>{formatFee(e.fee)}</Fact>
            <Fact icon={<Users className="size-4" />}>
              {e.capacity === null
                ? `${e.seatsTaken} registered · no seat limit`
                : `${e.spotsLeft} of ${e.capacity} seats left`}
            </Fact>
            {e.registrationDeadline && (
              <Fact icon={<Clock className="size-4" />}>
                Register by {format(new Date(e.registrationDeadline), "d MMM yyyy, h:mm a")}
              </Fact>
            )}
          </dl>

          {upcoming && !cancelled && e.status === "published" && (
            <div className="mt-6">
              <Countdown date={e.startsAt} />
            </div>
          )}

          {isEventModerator && <ModeratorTools event={e} />}
          {isAdmin && <AdminTools event={e} />}
        </div>
      </motion.article>

      <div className={cn("mt-6 grid gap-6", isMember && "lg:grid-cols-[minmax(0,1fr)_22rem]")}>
        <div className="space-y-6">
          <section className="rounded-3xl border bg-card p-6">
            <h2 className="font-bold">About this event</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {e.description}
            </p>
          </section>
          {e.updates.length > 0 && (
            <section className="rounded-3xl border bg-card p-6">
              <h2 className="flex items-center gap-2 font-bold">
                <Megaphone className="size-4 text-primary" /> Updates
              </h2>
              <ul className="mt-3 space-y-3">
                {e.updates.map((u) => (
                  <li key={u.id} className="rounded-xl border bg-background/50 p-3">
                    <p className="whitespace-pre-line text-sm">{u.text}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(u.createdAt), { addSuffix: true })}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <EventMoney event={e} />
          {isOver(e) && <EventRecap event={e} />}
          {isOver(e) && <EventFeedback event={e} />}
          <EventSports event={e} />
          <EventTeam event={e} />
          <EventDiscussion event={e} />
        </div>
        {/* Staff accounts don't register for events. */}
        {isMember && (
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <RegisterPanel event={e} />
          </aside>
        )}
      </div>
    </div>
  );
}

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-primary">{icon}</span>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

// ---------- Staff banners (approval state) ----------

function StaffBanners({ event: e, isAdmin }: { event: EventDetail; isAdmin: boolean }) {
  const banners: ReactNode[] = [];
  if (e.status === "pending") {
    banners.push(
      <Banner key="p" tone="info" title="Waiting for admin approval">
        Only moderators and admins can see this event until it is approved.
        {isAdmin && (
          <div className="mt-3">
            <ApprovalActions eventId={e.id} title={e.title} isRevision={false} />
          </div>
        )}
      </Banner>,
    );
  }
  if (e.status === "rejected") {
    banners.push(
      <Banner key="r" tone="danger" title="Not approved">
        {e.rejectionReason} Edit the event to resubmit it.
      </Banner>,
    );
  }
  if (e.pendingRevision) {
    banners.push(
      <Banner key="rev" tone="info" title="An edit is waiting for approval">
        The page below shows the live version. The edit changes the title to “
        {e.pendingRevision.data.title}”, starts{" "}
        {format(new Date(e.pendingRevision.data.startsAt), "d MMM yyyy, h:mm a")} at{" "}
        {e.pendingRevision.data.venue}, fee {formatFee(e.pendingRevision.data.fee)}.
        {isAdmin && (
          <div className="mt-3">
            <ApprovalActions eventId={e.id} title={e.title} isRevision />
          </div>
        )}
      </Banner>,
    );
  } else if (e.status === "published" && e.rejectionReason) {
    banners.push(
      <Banner key="rr" tone="danger" title="Your last edit was not approved">
        {e.rejectionReason}
      </Banner>,
    );
  }
  return banners.length ? <div className="mt-2 space-y-3">{banners}</div> : null;
}

function Banner({
  tone,
  title,
  children,
}: {
  tone: "info" | "danger";
  title: string;
  children: ReactNode;
}) {
  const style =
    tone === "danger" ? "border-destructive/40 bg-destructive/5" : "border-primary/40 bg-primary/5";
  return (
    <div className={`rounded-2xl border p-4 text-sm ${style}`}>
      <p className="font-semibold">{title}</p>
      <div className="mt-1 text-muted-foreground">{children}</div>
    </div>
  );
}

// ---------- Share ----------

function ShareButton({ event: e }: { event: EventDetail }) {
  if (e.status !== "published" && e.status !== "cancelled") return null;
  const share = async () => {
    const url = shareUrl(e.id);
    try {
      if (navigator.share) {
        await navigator.share({ title: e.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied", { description: "Paste it in the Facebook or WhatsApp group." });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // closed the share sheet
      toast.error("Couldn't share. Copy the address from the browser bar instead.");
    }
  };
  return (
    <Button variant="outline" onClick={share} className="min-h-11 shrink-0 rounded-xl">
      <Share2 className="size-4" /> Share
    </Button>
  );
}

// ---------- Registration (member) ----------

function RegisterPanel({ event: e }: { event: EventDetail }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const mine = e.myRegistration;
  const holdsSeat = mine?.status === "pending" || mine?.status === "confirmed";

  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.detail(e.id) });

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      await refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const cancelRegistration = () =>
    run(() => api(`/events/${e.id}/registration`, "DELETE"), "Registration cancelled");

  let body: ReactNode;
  if (e.status === "cancelled") {
    body = (
      <Status icon={<XCircle className="size-5 text-destructive" />} title="Event cancelled" />
    );
  } else if (!user) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          {e.registration.open
            ? "Sign in to register for this event."
            : CLOSED_TEXT[e.registration.reason!]}
        </p>
        {e.registration.open && (
          <Button asChild className="mt-4 min-h-11 w-full rounded-xl">
            <Link to="/auth">Sign in to register</Link>
          </Button>
        )}
      </>
    );
  } else if (mine?.status === "confirmed") {
    body = (
      <>
        <Status
          icon={<CheckCircle2 className="size-5 text-emerald-500" />}
          title="You're registered"
          text={e.fee ? "Your payment was confirmed." : "See you there!"}
        />
        <CancelButton busy={busy} paid={!!e.fee} onConfirm={cancelRegistration} />
      </>
    );
  } else if (mine?.status === "pending") {
    body = (
      <>
        <Status
          icon={<Hourglass className="size-5 text-amber-500" />}
          title="Payment submitted"
          text="A moderator will check it and confirm your seat."
        />
        <p className="mt-3 text-xs text-muted-foreground">
          {mine.transactionId && <>Transaction ID: {mine.transactionId}. </>}
          {mine.senderAccount && <>Sent from: {mine.senderAccount}.</>}
        </p>
        <CancelButton busy={busy} paid onConfirm={cancelRegistration} />
      </>
    );
  } else if (!e.registration.open) {
    body = (
      <Status
        icon={<AlertTriangle className="size-5 text-muted-foreground" />}
        title="Registration closed"
        text={CLOSED_TEXT[e.registration.reason!]}
      />
    );
  } else if (e.fee === null) {
    body = (
      <Button
        disabled={busy}
        className="min-h-11 w-full rounded-xl"
        onClick={() => run(() => api(`/events/${e.id}/register`, "POST", {}), "You're registered!")}
      >
        {busy && <Loader2 className="size-4 animate-spin" />}
        Register — free
      </Button>
    );
  } else {
    body = (
      <>
        {mine?.status === "rejected" && (
          <div className="mb-4 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <p className="font-semibold">Payment not accepted</p>
            <p className="mt-1 text-muted-foreground">{mine.rejectionReason}</p>
            <p className="mt-1 text-muted-foreground">
              Correct the details below and submit again.
            </p>
          </div>
        )}
        <PaymentForm event={e} onDone={refresh} />
      </>
    );
  }

  return (
    <section className="rounded-3xl border bg-card p-6">
      <h2 className="font-bold">Registration</h2>
      {!holdsSeat && e.status === "published" && e.registration.open && e.spotsLeft !== null && (
        <p className="mt-1 text-xs text-muted-foreground">{e.spotsLeft} seats left</p>
      )}
      <div className="mt-4">{body}</div>
    </section>
  );
}

function Status({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex gap-3">
      {icon}
      <div>
        <p className="font-semibold">{title}</p>
        {text && <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>}
      </div>
    </div>
  );
}

function CancelButton({
  busy,
  paid,
  onConfirm,
}: {
  busy: boolean;
  paid: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={busy} className="mt-4 min-h-11 w-full rounded-xl">
          Cancel my registration
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel your registration?</AlertDialogTitle>
          <AlertDialogDescription>
            Your seat goes to someone else.
            {paid && " Refunds are handled outside the app: contact a moderator."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11 rounded-xl">Keep it</AlertDialogCancel>
          <AlertDialogAction className="min-h-11 rounded-xl" onClick={onConfirm}>
            Cancel registration
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Paid event: pick the account you sent the fee to, then give the transaction ID or sender number. */
function PaymentForm({ event: e, onDone }: { event: EventDetail; onDone: () => Promise<unknown> }) {
  const previous = e.myRegistration;
  const [accountId, setAccountId] = useState<number | null>(
    previous?.paymentAccountId ?? e.paymentAccounts[0]?.id ?? null,
  );
  const [transactionId, setTransactionId] = useState(previous?.transactionId ?? "");
  const [senderAccount, setSenderAccount] = useState(previous?.senderAccount ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!transactionId.trim() && !senderAccount.trim()) {
      setErrors({ transactionId: "Enter the transaction ID or the number you paid from" });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await api(`/events/${e.id}/register`, "POST", {
        payment: { paymentAccountId: accountId, transactionId, senderAccount },
      });
      toast.success("Payment submitted", { description: "A moderator will confirm your seat." });
      await onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not submit");
      await onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        1. Send <span className="font-semibold text-foreground">{formatFee(e.fee)}</span> to one of
        these accounts:
      </p>
      <div className="space-y-2" role="radiogroup" aria-label="Account you paid to">
        {e.paymentAccounts.map((a) => (
          <label
            key={a.id}
            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm ${
              accountId === a.id ? "border-primary bg-primary/5" : ""
            }`}
          >
            <input
              type="radio"
              name="account"
              className="accent-primary"
              checked={accountId === a.id}
              onChange={() => setAccountId(a.id)}
            />
            <span className="font-semibold">{a.provider}</span>
            <span className="tabular-nums text-muted-foreground">{a.accountNumber}</span>
          </label>
        ))}
        {errors["paymentAccountId"] && (
          <p className="text-xs text-destructive">{errors["paymentAccountId"]}</p>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        2. Tell us how to find your payment (one is enough):
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="tx">Transaction ID</Label>
        <Input
          id="tx"
          value={transactionId}
          onChange={(ev) => setTransactionId(ev.target.value)}
          maxLength={50}
          autoComplete="off"
          className="rounded-xl"
        />
        {errors["transactionId"] && (
          <p className="text-xs text-destructive">{errors["transactionId"]}</p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sender">Number you paid from</Label>
        <Input
          id="sender"
          inputMode="tel"
          value={senderAccount}
          onChange={(ev) => setSenderAccount(ev.target.value)}
          maxLength={20}
          placeholder="01XXXXXXXXX"
          className="rounded-xl"
        />
      </div>
      <Button
        type="submit"
        disabled={busy || accountId === null}
        className="min-h-11 w-full rounded-xl"
      >
        {busy && <Loader2 className="size-4 animate-spin" />}
        Submit payment
      </Button>
    </form>
  );
}

// ---------- Moderator tools ----------

/** Delete an event for good (moderators and admins). Used by both staff toolbars. */
function DeleteEventButton({ event: e }: { event: EventDetail }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const deleteEvent = async () => {
    try {
      await api(`/events/${e.id}`, "DELETE");
      toast.success("Event deleted");
      // Leave the page first, so the deleted event isn't fetched again.
      await navigate({ to: "/events" });
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete");
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="min-h-11 rounded-xl text-destructive">
          <Trash2 className="size-4" /> Delete event
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{e.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            The event is removed for good, with its registrations, payment details, update notes,
            budget, team, discussion and feedback. Anyone still registered is notified. This can't be undone; to keep a record, cancel
            the event instead.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11 rounded-xl">Keep the event</AlertDialogCancel>
          <AlertDialogAction className="min-h-11 rounded-xl bg-destructive text-white hover:bg-destructive/90" onClick={deleteEvent}>
            Delete event
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

}

/** Admins don't run events; they can only delete one (the server checks the role too). */
function AdminTools({ event: e }: { event: EventDetail }) {
  return (
    <div className="mt-6 flex flex-wrap gap-2 border-t pt-6">
      <DeleteEventButton event={e} />
    </div>
  );
}


function ModeratorTools({ event: e }: { event: EventDetail }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.all });

  const cancelEvent = async () => {
    try {
      await api(`/events/${e.id}/cancel`, "POST");
      toast.success("Event cancelled", { description: "Registrants have been notified." });
      await refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not cancel");
    }
  };

  const deleteButton = <DeleteEventButton event={e} />;

  const setRegistration = async (close: boolean) => {
    if (close && !window.confirm("Close registration now? Nobody can register until you open it again.")) return;
    try {
      await api(`/events/${e.id}/registration/${close ? "close" : "open"}`, "POST");
      toast.success(close ? "Registration closed" : "Registration opened again");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not change registration");
    }
    await refresh();
  };

  // A cancelled event can't be changed any more; it can only be deleted.
  if (e.status === "cancelled") {
    return <div className="mt-6 flex flex-wrap gap-2 border-t pt-6">{deleteButton}</div>;
  }
  return (
    <div className="mt-6 flex flex-wrap gap-2 border-t pt-6">
      <Button
        variant="outline"
        className="min-h-11 rounded-xl"
        onClick={() => navigate({ to: "/events/$id/edit", params: { id: String(e.id) } })}
      >
        <Pencil className="size-4" /> Edit
      </Button>
      <Button asChild variant="outline" className="min-h-11 rounded-xl">
        <Link to="/events/$id/budget" params={{ id: String(e.id) }}>
          <Wallet className="size-4" /> Budget
        </Link>
      </Button>
      <Button asChild variant="outline" className="min-h-11 rounded-xl">
        <Link to="/events/$id/team" params={{ id: String(e.id) }}>
          <HandHeart className="size-4" /> Team
        </Link>
      </Button>
      {e.type === "sports" && (
        <Button asChild variant="outline" className="min-h-11 rounded-xl">
          <Link to="/events/$id/sports" params={{ id: String(e.id) }}>
            <Trophy className="size-4" /> Teams & matches
          </Link>
        </Button>
      )}
      {e.status === "published" && (
        <>
          <Button asChild variant="outline" className="min-h-11 rounded-xl">
            <Link to="/events/$id/registrants" params={{ id: String(e.id) }}>
              <Users className="size-4" /> Registrants
            </Link>
          </Button>
          <Button asChild variant="outline" className="min-h-11 rounded-xl">
            <Link to="/events/$id/checkin" params={{ id: String(e.id) }}>
              <ClipboardCheck className="size-4" /> Check-in
            </Link>
          </Button>
          <UpdateNoteDialog eventId={e.id} onPosted={refresh} />
        </>
      )}
      {new Date(e.endsAt) > new Date() &&
        (e.registrationClosedAt ? (
          <Button variant="outline" className="min-h-11 rounded-xl" onClick={() => setRegistration(false)}>
            <LockOpen className="size-4" /> Open registration
          </Button>
        ) : (
          <Button variant="outline" className="min-h-11 rounded-xl" onClick={() => setRegistration(true)}>
            <Lock className="size-4" /> Close registration
          </Button>
        ))}
      {(e.status === "pending" || e.status === "published") && (
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="min-h-11 rounded-xl text-destructive">
            <XCircle className="size-4" /> Cancel event
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel “{e.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This takes effect at once, notifies everyone registered and can't be undone. Refunds
              are handled outside the app.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-xl">Keep the event</AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 rounded-xl bg-destructive text-white hover:bg-destructive/90"
              onClick={cancelEvent}
            >
              Cancel event
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      )}
      {deleteButton}
    </div>
  );
}

function UpdateNoteDialog({
  eventId,
  onPosted,
}: {
  eventId: number;
  onPosted: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    try {
      await api(`/events/${eventId}/updates`, "POST", { text });
      toast.success("Update posted", { description: "Registrants have been notified." });
      setText("");
      setOpen(false);
      await onPosted();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not post");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="min-h-11 rounded-xl">
          <Megaphone className="size-4" /> Post update
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Post an update</DialogTitle>
            <DialogDescription>
              Shown on the event page right away and sent to everyone registered. No approval
              needed.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            required
            maxLength={1000}
            value={text}
            onChange={(ev) => setText(ev.target.value)}
            placeholder="e.g. Gates open at 5 pm. Bring your student ID."
            className="min-h-28 rounded-xl"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-xl"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
            <Button type="submit" disabled={busy} className="min-h-11 rounded-xl">
              {busy && <Loader2 className="size-4 animate-spin" />}
              Post
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
