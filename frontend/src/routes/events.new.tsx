import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { eventKeys } from "@/lib/events";
import { EventForm } from "@/components/msa/event-form";

export const Route = createFileRoute("/events/new")({
  head: () => ({ meta: [{ title: "Create Event — Mymensingh Student Association" }] }),
  component: NewEvent,
});

function NewEvent() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isLoading && user?.role !== "moderator") navigate({ to: "/events" });
  }, [isLoading, user, navigate]);
  if (user?.role !== "moderator") return null;

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <Link
        to="/events"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All events
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Create event</h1>
      <div className="mt-6">
        <EventForm
          submitLabel="Submit for approval"
          note="An admin approves the event before it goes public. You'll be notified of the decision."
          onSubmit={async (input) => {
            const created = await api<{ id: number }>("/events", "POST", input);
            toast.success("Submitted for approval");
            await queryClient.invalidateQueries({ queryKey: eventKeys.all });
            navigate({ to: "/events/$id", params: { id: String(created.id) } });
          }}
        />
      </div>
    </div>
  );
}
