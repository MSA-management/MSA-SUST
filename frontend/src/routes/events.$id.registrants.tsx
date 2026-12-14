import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, Check, Download, Search, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { eventKeys, useEvent, type Registrant, type RegistrationStatus } from "@/lib/events";
import { ReasonDialog } from "@/components/msa/reason-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/events/$id/registrants")({
  head: () => ({ meta: [{ title: "Registrants — Mymensingh Student Association" }] }),
  component: Registrants,
});

const STATUS_STYLE: Record<RegistrationStatus, string> = {
  confirmed: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  pending: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  rejected: "bg-destructive/15 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
};

function Registrants() {
  const { id } = Route.useParams();
  const eventId = Number(id);
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const event = useEvent(eventId);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [rejecting, setRejecting] = useState<Registrant | null>(null);

  // Search after the moderator stops typing.
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!isLoading && user?.role !== "moderator") navigate({ to: "/events/$id", params: { id } });
  }, [isLoading, user, navigate, id]);

  const list = useQuery({
    queryKey: eventKeys.registrants(eventId, query),
    queryFn: () =>
      api<Registrant[]>(`/events/${eventId}/registrants?search=${encodeURIComponent(query)}`),
    enabled: user?.role === "moderator",
    placeholderData: keepPreviousData,
  });

  if (user?.role !== "moderator") return null;

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["events", "registrants", eventId] }),
      queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
      queryClient.invalidateQueries({ queryKey: eventKeys.payments }),
    ]);

  const confirm = async (r: Registrant) => {
    try {
      await api(`/registrations/${r.id}/confirm`, "POST");
      toast.success(`Confirmed ${r.user.fullName}`);
      await refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not confirm");
      await refresh();
    }
  };

  const setAttended = async (r: Registrant, attended: boolean) => {
    try {
      await api(`/registrations/${r.id}/attendance`, "PATCH", { attended });
      await refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save attendance");
    }
  };

  const rows = list.data ?? [];
  const confirmed = rows.filter((r) => r.status === "confirmed");
  const attended = confirmed.filter((r) => r.attended).length;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6">
      <Link
        to="/events/$id"
        params={{ id }}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to the event
      </Link>
      <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Registrants</h1>
          <p className="mt-1 truncate text-sm text-muted-foreground">{event.data?.title}</p>
        </div>
        <Button asChild variant="outline" className="min-h-11 rounded-xl">
          {/* A plain link: the browser downloads the file with the session cookie. */}
          <a href={`/api/events/${eventId}/registrants.csv`} download>
            <Download className="size-4" /> Export CSV
          </a>
        </Button>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, username or email"
            aria-label="Search registrants"
            className="min-h-11 rounded-xl pl-9"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {confirmed.length} confirmed · {attended} attended
        </p>
      </div>

      {list.isPending ? (
        <div className="mt-6 h-40 animate-pulse rounded-2xl border bg-card" />
      ) : rows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {query ? "Nobody matches that search." : "No registrations yet."}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-2xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{r.user.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    @{r.user.username} · {r.user.email} · {r.user.department ?? "—"} ·{" "}
                    {r.user.session}
                  </p>
                </div>
                <Badge className={`rounded-full border-0 capitalize ${STATUS_STYLE[r.status]}`}>
                  {r.status}
                </Badge>
              </div>

              {(r.transactionId || r.senderAccount || r.provider) && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {r.provider && (
                    <>
                      Paid via {r.provider} to {r.paidTo}.{" "}
                    </>
                  )}
                  {r.transactionId && (
                    <>
                      Transaction ID: <span className="font-mono">{r.transactionId}</span>.{" "}
                    </>
                  )}
                  {r.senderAccount && (
                    <>
                      Sender: <span className="font-mono">{r.senderAccount}</span>.
                    </>
                  )}
                </p>
              )}
              {r.status === "rejected" && r.rejectionReason && (
                <p className="mt-1 text-sm text-destructive">Rejected: {r.rejectionReason}</p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                Registered {format(new Date(r.registeredAt), "d MMM yyyy, h:mm a")}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {r.status === "pending" && (
                  <>
                    <Button className="min-h-11 rounded-xl" onClick={() => confirm(r)}>
                      <Check className="size-4" /> Confirm payment
                    </Button>
                    <Button
                      variant="outline"
                      className="min-h-11 rounded-xl"
                      onClick={() => setRejecting(r)}
                    >
                      <X className="size-4" /> Reject
                    </Button>
                  </>
                )}
                {r.status === "confirmed" && (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm">
                    <Checkbox
                      checked={r.attended}
                      onCheckedChange={(v) => setAttended(r, v === true)}
                    />
                    Attended
                  </label>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ReasonDialog
        open={!!rejecting}
        onOpenChange={(open) => !open && setRejecting(null)}
        title="Reject this payment?"
        description={`${rejecting?.user.fullName ?? ""} sees your reason and can correct the details and submit again.`}
        onSubmit={async (reason) => {
          await api(`/registrations/${rejecting!.id}/reject`, "POST", { reason });
          toast.success("Payment rejected");
          await refresh();
        }}
      />
    </div>
  );
}
