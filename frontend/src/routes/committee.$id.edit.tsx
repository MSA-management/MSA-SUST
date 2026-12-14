import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { committeeKeys, useCommittee, type CommitteeDetail, type CommitteeInput } from "@/lib/people";
import { CommitteeForm } from "@/components/msa/committee-form";
import { CommitteeView } from "@/components/msa/committee-view";

export const Route = createFileRoute("/committee/$id/edit")({
  head: () => ({ meta: [{ title: "Edit Committee — Mymensingh Student Association" }] }),
  component: EditCommittee,
});

/** Start from the waiting change if there is one, else the saved committee. */
const startingValues = (c: CommitteeDetail): CommitteeInput =>
  c.pendingChange?.data ?? {
    name: c.name, startYear: c.startYear, endYear: c.endYear, isCurrent: c.isCurrent,
    members: c.members.map(({ userId, displayName, post, rank, academicSession, departmentId, phone, email }) =>
      ({ userId, displayName, post, rank, academicSession, departmentId, phone, email })),
  };

/** Moderators edit here; admins and moderators also see the approval state and preview. */
function EditCommittee() {
  const { id } = Route.useParams();
  const { user, isLoading, isModerator } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const committee = useCommittee(Number(id));

  useEffect(() => {
    if (!isLoading && !isModerator) navigate({ to: "/committee" });
  }, [isLoading, isModerator, navigate]);
  if (!isModerator) return null;
  if (committee.isPending) return <div className="mx-auto max-w-3xl px-4 sm:px-6">Loading…</div>;
  if (committee.isError) return <div className="mx-auto max-w-3xl px-4 sm:px-6">This committee couldn't be loaded.</div>;
  const c = committee.data;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6">
      <Link to="/committee" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Committee</Link>
      <h1 className="mt-2 text-2xl font-semibold">Committee {c.name}</h1>
      <CommitteeView committee={c} />
      {user?.role === "moderator" && (
        <div className="mt-10">
          <h2 className="mb-4 text-xl font-bold">Edit</h2>
          <CommitteeForm key={c.pendingChange?.submittedAt ?? c.id} initial={startingValues(c)} submitLabel="Submit changes for approval"
            onSubmit={async (input) => {
              await api(`/committee/${c.id}`, "PUT", input);
              toast.success("Submitted for approval");
              await queryClient.invalidateQueries({ queryKey: committeeKeys.all });
            }} />
        </div>
      )}
    </div>
  );
}
