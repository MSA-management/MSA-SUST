import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Check, Mail, Pencil, Phone, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { avatarFor } from "@/lib/msa-data";
import { committeeKeys, type CommitteeDetail } from "@/lib/people";
import { ReasonDialog } from "@/components/msa/reason-dialog";
import { TagBadge } from "@/components/msa/tag-badge";
import { Button } from "@/components/ui/button";

/** A committee's member cards (post order) plus, for staff, its approval state and actions. */
export function CommitteeView({ committee: c }: { committee: CommitteeDetail }) {
  const { user, isAdmin } = useAuth();
  return (
    <>
      <StaffBar committee={c} isAdmin={isAdmin} isModerator={user?.role === "moderator"} />
      {c.members.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed p-10 text-center">
          <p className="font-medium">No data yet</p>
          <p className="mt-1 text-sm text-muted-foreground">The members of the {c.name} committee haven't been added yet.</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {c.members.map((m, i) => (
            <motion.article key={m.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 9) * 0.05, type: "spring", stiffness: 220, damping: 24 }}
              className="card-hover rounded-2xl border bg-card p-5 text-center">
              <img src={m.photoUrl ?? avatarFor(m.displayName)} alt="" loading="lazy" className="mx-auto size-20 rounded-full border bg-secondary object-cover" />
              <TagBadge className="mt-3">{m.post}</TagBadge>
              <h2 className="mt-2 text-lg font-bold">
                {m.username ? <Link to="/directory/$username" params={{ username: m.username }} className="hover:underline">{m.displayName}</Link> : m.displayName}
              </h2>
              {m.department && <p className="text-xs text-muted-foreground">{m.department}</p>}
              {m.academicSession && <p className="mt-0.5 text-xs text-muted-foreground">Session {m.academicSession}</p>}
              {user ? (
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  {m.phone && <p className="flex items-center justify-center gap-1"><Phone className="size-3" /> <a href={`tel:${m.phone}`} className="hover:underline">{m.phone}</a></p>}
                  {m.email && <p className="flex items-center justify-center gap-1"><Mail className="size-3" /> <a href={`mailto:${m.email}`} className="break-all hover:underline">{m.email}</a></p>}
                </div>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">Sign in to see contact details.</p>
              )}
            </motion.article>
          ))}
        </div>
      )}
    </>
  );
}

/** Approval state for moderators/admins, with the admin's Approve / Reject. */
function StaffBar({ committee: c, isAdmin, isModerator }: { committee: CommitteeDetail; isAdmin: boolean; isModerator: boolean }) {
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  if (!isAdmin && !isModerator) return null;
  const refresh = () => queryClient.invalidateQueries({ queryKey: committeeKeys.all });
  const waiting = !!c.pendingChange;

  const approve = async () => {
    try {
      await api(`/committee/${c.id}/approve`, "POST");
      toast.success("Committee approved");
      await refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not approve");
    }
  };

  return (
    <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 text-sm">
      <div className="min-w-0 flex-1">
        {c.status === "rejected" && <p><span className="font-semibold">Not approved:</span> {c.rejectionReason}</p>}
        {waiting && <p><span className="font-semibold">{c.status === "approved" ? "An edit is waiting for approval." : "Waiting for approval."}</span> {c.status === "approved" && "The live version is shown."}{c.pendingChange!.data.isCurrent && " Approving makes it the current committee."}</p>}
        {!waiting && c.status === "approved" && c.rejectionReason && <p><span className="font-semibold">Last edit not approved:</span> {c.rejectionReason}</p>}
        {!waiting && c.status === "approved" && !c.rejectionReason && <p className="text-muted-foreground">Published.</p>}
      </div>
      {isModerator && (
        <Button asChild variant="outline" className="min-h-11 rounded-xl"><Link to="/committee/$id/edit" params={{ id: String(c.id) }}><Pencil className="size-4" /> Edit</Link></Button>
      )}
      {isAdmin && waiting && (
        <>
          <Button onClick={approve} className="min-h-11 rounded-xl"><Check className="size-4" /> Approve</Button>
          <Button variant="outline" onClick={() => setRejecting(true)} className="min-h-11 rounded-xl"><X className="size-4" /> Reject</Button>
          <ReasonDialog open={rejecting} onOpenChange={setRejecting} title="Reject this committee?"
            description="The moderator sees your reason. A live committee stays as it is."
            onSubmit={async (reason) => {
              await api(`/committee/${c.id}/reject`, "POST", { reason });
              toast.success("Rejected");
              await refresh();
            }} />
        </>
      )}
    </div>
  );
}
