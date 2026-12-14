import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { eventKeys } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { ReasonDialog } from "./reason-dialog";

/** Admin's Approve / Reject buttons for a pending event or a pending edit. */
export function ApprovalActions({
  eventId,
  title,
  isRevision,
}: {
  eventId: number;
  title: string;
  isRevision: boolean;
}) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.all });

  const approve = async () => {
    setBusy(true);
    try {
      await api(`/events/${eventId}/approve`, "POST");
      toast.success(isRevision ? "Edit approved and live" : "Event approved and published");
      await refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not approve");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={approve} disabled={busy} className="min-h-11 rounded-xl">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        {isRevision ? "Approve edit" : "Approve"}
      </Button>
      <Button variant="outline" onClick={() => setRejecting(true)} className="min-h-11 rounded-xl">
        <X className="size-4" /> Reject
      </Button>
      <ReasonDialog
        open={rejecting}
        onOpenChange={setRejecting}
        title={isRevision ? "Reject this edit?" : "Reject this event?"}
        description={
          isRevision
            ? `The live "${title}" stays as it is. The moderator sees your reason.`
            : `"${title}" won't be published. The moderator sees your reason and can resubmit.`
        }
        onSubmit={async (reason) => {
          await api(`/events/${eventId}/reject`, "POST", { reason });
          toast.success(isRevision ? "Edit rejected" : "Event rejected");
          await refresh();
        }}
      />
    </div>
  );
}
