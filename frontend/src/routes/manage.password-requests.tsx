import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Copy, KeyRound, Mail, MessageSquare, Phone, UserRound, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { resetRequestKeys, useResetRequests, type ResetRequest } from "@/lib/staff";
import { StaffPage } from "@/components/msa/staff-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/manage/password-requests")({
  head: () => ({ meta: [{ title: "Password requests — Mymensingh Student Association" }] }),
  component: () => (
    <StaffPage
      title="Password requests"
      allow="staff"
      intro="People who asked for a new password from the sign-in page. Check it's really them, set a temporary password, and send it privately. Moderators handle members; admins also handle staff accounts."
    >
      <Requests />
    </StaffPage>
  ),
});

type Action = { kind: "resolve" | "dismiss"; request: ResetRequest };

function Requests() {
  const queryClient = useQueryClient();
  const requests = useResetRequests();
  const [action, setAction] = useState<Action | null>(null);
  const [issued, setIssued] = useState<{ username: string; password: string } | null>(null);

  const run = async ({ kind, request }: Action) => {
    try {
      if (kind === "resolve") {
        const r = await api<{ temporaryPassword: string }>(`/password-reset/requests/${request.id}/resolve`, "POST");
        setIssued({ username: request.username, password: r.temporaryPassword });
      } else {
        await api(`/password-reset/requests/${request.id}/dismiss`, "POST");
        toast.success("Request dismissed");
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    }
    await queryClient.invalidateQueries({ queryKey: resetRequestKeys.all });
  };

  // The dialogs below stay mounted even when the list becomes empty (the last request handled).
  return (
    <>
      {requests.isPending ? (
        <div className="h-32 animate-pulse rounded-lg border" />
      ) : !requests.data?.length ? (
        <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">No open requests.</p>
      ) : (
        <ul className="space-y-3">
          {requests.data.map((r) => (
            <li key={r.id} className="rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{r.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    @{r.username} · asked {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}
                  </p>
                </div>
                {r.role !== "member" && <Badge variant="secondary" className="rounded-full capitalize">{r.role}</Badge>}
              </div>
              <dl className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
                {r.contact && <Row icon={UserRound} label="Reach them at" value={r.contact} />}
                {r.phone && <Row icon={Phone} label="Phone on account" value={r.phone} />}
                <Row icon={Mail} label="Email on account" value={r.email} />
                {r.message && <Row icon={MessageSquare} label="Message" value={r.message} wide />}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button className="h-11 rounded-md" onClick={() => setAction({ kind: "resolve", request: r })}>
                  <KeyRound className="size-4" /> Set temporary password
                </Button>
                <Button variant="outline" className="h-11 rounded-md" onClick={() => setAction({ kind: "dismiss", request: r })}>
                  <X className="size-4" /> Dismiss
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={!!action} onOpenChange={(o) => !o && setAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {action?.kind === "resolve" ? `Reset @${action.request.username}'s password?` : "Dismiss this request?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {action?.kind === "resolve"
                ? "You'll get a temporary password to send them privately. They must change it when they next sign in, and their other sessions end now."
                : "Their password stays the same. They can send a new request."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11 rounded-md">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="h-11 rounded-md"
              onClick={() => {
                const a = action;
                setAction(null);
                if (a) void run(a);
              }}
            >
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!issued} onOpenChange={(o) => !o && setIssued(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Temporary password for @{issued?.username}</DialogTitle>
            <DialogDescription>
              Send it to them privately (phone or in person). It is shown only once, and they must change it at next sign-in.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded-md border bg-secondary px-4 py-3 text-center font-mono text-lg tracking-wider">
              {issued?.password}
            </code>
            <Button
              variant="outline"
              size="icon"
              className="size-11 rounded-md"
              aria-label="Copy"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(issued?.password ?? "");
                  toast.success("Copied");
                } catch {
                  toast.error("Copy failed");
                }
              }}
            >
              <Copy className="size-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Row({ icon: Icon, label, value, wide }: { icon: typeof Phone; label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}
