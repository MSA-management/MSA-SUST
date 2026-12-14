import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { eventKeys, useEvent, type EventDetail, type EventInput } from "@/lib/events";
import { EventForm } from "@/components/msa/event-form";

export const Route = createFileRoute("/events/$id/edit")({
  head: () => ({ meta: [{ title: "Edit Event — Mymensingh Student Association" }] }),
  component: EditEvent,
});

/** The values to start editing from: a waiting edit if there is one, else the live event. */
const startingValues = (e: EventDetail): EventInput =>
  // Edits saved before event types existed have no type: keep the live one.
  e.pendingRevision ? { ...e.pendingRevision.data, type: e.pendingRevision.data.type ?? e.type } : {
    title: e.title,
    type: e.type,
    description: e.description,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    venue: e.venue,
    coverUrl: e.coverUrl,
    capacity: e.capacity,
    fee: e.fee,
    registrationDeadline: e.registrationDeadline,
    paymentAccounts: e.paymentAccounts,
  };

function EditEvent() {
  const { id } = Route.useParams();
  const eventId = Number(id);
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const event = useEvent(eventId);

  useEffect(() => {
    if (!isLoading && user?.role !== "moderator") navigate({ to: "/events/$id", params: { id } });
  }, [isLoading, user, navigate, id]);
  if (user?.role !== "moderator") return null;

  if (event.isPending) return <div className="mx-auto max-w-3xl px-4 sm:px-6">Loading…</div>;
  if (event.isError) {
    return <div className="mx-auto max-w-3xl px-4 sm:px-6">This event couldn't be loaded.</div>;
  }
  const e = event.data;
  const live = e.status === "published";

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <Link
        to="/events/$id"
        params={{ id }}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to the event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Edit event</h1>
      {e.status === "cancelled" ? (
        <p className="mt-6 text-sm text-muted-foreground">A cancelled event can't be edited.</p>
      ) : (
        <div className="mt-6">
          <EventForm
            initial={startingValues(e)}
            submitLabel={live ? "Submit edit for approval" : "Save and submit for approval"}
            note={
              live
                ? "This event is live. Your edit waits for admin approval; until then members see the current version. Registrants are notified once it's approved."
                : e.status === "rejected"
                  ? "Saving resubmits the event for admin approval."
                  : "The event is still waiting for approval. Saving updates what the admin will review."
            }
            onSubmit={async (input) => {
              await api(`/events/${eventId}`, "PUT", input);
              toast.success(live ? "Edit submitted for approval" : "Saved and submitted");
              await queryClient.invalidateQueries({ queryKey: eventKeys.all });
              navigate({ to: "/events/$id", params: { id } });
            }}
          />
        </div>
      )}
    </div>
  );
}
