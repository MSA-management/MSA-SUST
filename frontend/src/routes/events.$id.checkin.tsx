import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Circle, Search } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { avatarFor } from "@/lib/msa-data";
import { eventKeys } from "@/lib/events";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events/$id/checkin")({
  head: () => ({ meta: [{ title: "Check-in — Mymensingh Student Association" }] }),
  component: CheckinPage,
});

type Checkin = {
  event: { id: number; title: string; startsAt: string; endsAt: string };
  people: {
    id: number;
    attended: boolean;
    user: { fullName: string; username: string; photoUrl: string | null; session: string | null; department: string | null };
  }[];
};

/** Door check-in for moderators and the organising team: tap a name to mark them present. */
function CheckinPage() {
  const { id } = Route.useParams();
  const eventId = Number(id);
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const key = eventKeys.checkin(eventId, search.trim());

  const list = useQuery({
    queryKey: key,
    queryFn: () => api<Checkin>(`/events/${eventId}/checkin?search=${encodeURIComponent(search.trim())}`),
    enabled: !!user,
    placeholderData: (prev) => prev,
  });

  const toggle = async (registrationId: number, attended: boolean) => {
    // Show the tick at once; undo if the server says no.
    queryClient.setQueryData<Checkin>(key, (d) =>
      d && { ...d, people: d.people.map((p) => (p.id === registrationId ? { ...p, attended } : p)) },
    );
    try {
      await api(`/events/${eventId}/checkin/${registrationId}`, "PATCH", { attended });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    }
    await queryClient.invalidateQueries({ queryKey: ["events", "checkin", eventId] });
  };

  const forbidden = list.error instanceof ApiError && list.error.status === 403;
  const d = list.data;
  const present = d?.people.filter((p) => p.attended).length ?? 0;

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6">
      <Link
        to="/events/$id"
        params={{ id }}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Check-in</h1>
      {d && (
        <p className="mt-1 text-sm text-muted-foreground">
          {d.event.title} · {format(new Date(d.event.startsAt), "d MMM yyyy")}
        </p>
      )}

      {!user || forbidden ? (
        <p className="mt-6 rounded-lg border p-6 text-sm text-muted-foreground">
          Only moderators and the event's organising team can check people in.
        </p>
      ) : list.isError ? (
        <p className="mt-6 text-sm text-destructive">Could not load the list.</p>
      ) : (
        <>
          <div className="sticky top-16 z-10 mt-4 space-y-3 bg-background py-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search by name"
                placeholder="Search by name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-12 pl-9 text-base"
              />
            </div>
            {d && (
              <p className="text-sm">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{present}</span>
                <span className="text-muted-foreground"> checked in of {d.people.length} {search.trim() ? "found" : "confirmed"}</span>
              </p>
            )}
          </div>

          {list.isPending ? (
            <div className="mt-2 h-40 animate-pulse rounded-lg border" />
          ) : d!.people.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              {search.trim() ? "No one by that name." : "No confirmed registrations yet."}
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {d!.people.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => toggle(p.id, !p.attended)}
                    aria-pressed={p.attended}
                    className={cn(
                      "flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
                      p.attended ? "border-emerald-500/50 bg-emerald-500/5" : "hover:bg-secondary",
                    )}
                  >
                    <img src={p.user.photoUrl ?? avatarFor(p.user.fullName)} alt="" className="size-9 shrink-0 rounded-full border object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.user.fullName}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[p.user.department, p.user.session].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {p.attended ? (
                      <CheckCircle2 className="size-6 shrink-0 text-emerald-500" aria-label="Checked in" />
                    ) : (
                      <Circle className="size-6 shrink-0 text-muted-foreground/50" aria-label="Not checked in" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
