import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { eventKeys, formatFee, type PaymentGroup } from "@/lib/events";
import { ReasonDialog } from "@/components/msa/reason-dialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/manage/payments")({
  head: () => ({ meta: [{ title: "Payments — Mymensingh Student Association" }] }),
  component: Payments,
});

type Pending = PaymentGroup["registrations"][number];

/** Moderator's queue of paid registrations to check against the MFS statement. */
function Payments() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState<Pending | null>(null);
  const isEventModerator = user?.role === "moderator";

  useEffect(() => {
    if (!isLoading && !isEventModerator) navigate({ to: "/manage" });
  }, [isLoading, isEventModerator, navigate]);

  const queue = useQuery({
    queryKey: eventKeys.payments,
    queryFn: () => api<PaymentGroup[]>("/events/payments"),
    enabled: isEventModerator,
  });
  if (!isEventModerator) return null;

  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.all });

  const confirm = async (r: Pending) => {
    try {
      await api(`/registrations/${r.id}/confirm`, "POST");
      toast.success(`Confirmed ${r.user.fullName}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not confirm");
    }
    await refresh();
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold">Payments to verify</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Check each one against the MFS account statement, then confirm or reject with a reason.
      </p>

      {queue.isPending ? (
        <div className="mt-6 h-40 animate-pulse rounded-2xl border bg-card" />
      ) : !queue.data?.length ? (
        <p className="mt-6 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          No payments waiting. All caught up.
        </p>
      ) : (
        <div className="mt-6 space-y-8">
          {queue.data.map((group) => (
            <section key={group.event.id}>
              <Link
                to="/events/$id"
                params={{ id: String(group.event.id) }}
                className="text-lg font-bold hover:underline"
              >
                {group.event.title}
              </Link>
              <p className="text-sm text-muted-foreground">
                {format(new Date(group.event.startsAt), "d MMM yyyy")} · fee{" "}
                {formatFee(group.event.fee)} · {group.registrations.length} waiting
              </p>
              <ul className="mt-3 space-y-3">
                {group.registrations.map((r) => (
                  <li key={r.id} className="rounded-2xl border bg-card p-4">
                    <p className="font-semibold">
                      {r.user.fullName}{" "}
                      <span className="font-normal text-muted-foreground">@{r.user.username}</span>
                    </p>
                    <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-3">
                      <div>
                        <dt className="text-xs text-muted-foreground">Transaction ID</dt>
                        <dd className="font-mono">{r.transactionId ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Sender</dt>
                        <dd className="font-mono">{r.senderAccount ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Paid to</dt>
                        <dd>{r.provider ? `${r.provider} ${r.paidTo}` : "—"}</dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Submitted {formatDistanceToNow(new Date(r.submittedAt), { addSuffix: true })}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <Button className="min-h-11 rounded-xl" onClick={() => confirm(r)}>
                        <Check className="size-4" /> Confirm
                      </Button>
                      <Button
                        variant="outline"
                        className="min-h-11 rounded-xl"
                        onClick={() => setRejecting(r)}
                      >
                        <X className="size-4" /> Reject
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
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
