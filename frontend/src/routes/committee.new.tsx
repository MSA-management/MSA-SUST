import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { committeeKeys } from "@/lib/people";
import { CommitteeForm } from "@/components/msa/committee-form";

export const Route = createFileRoute("/committee/new")({
  head: () => ({ meta: [{ title: "New Committee — Mymensingh Student Association" }] }),
  component: NewCommittee,
});

function NewCommittee() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!isLoading && user?.role !== "moderator") navigate({ to: "/committee" });
  }, [isLoading, user, navigate]);
  if (user?.role !== "moderator") return null;

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <Link to="/committee" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Committee</Link>
      <h1 className="mt-2 text-2xl font-semibold">New committee</h1>
      <div className="mt-6">
        <CommitteeForm submitLabel="Submit for approval" onSubmit={async (input) => {
          const created = await api<{ id: number }>("/committee", "POST", input);
          toast.success("Submitted for approval");
          await queryClient.invalidateQueries({ queryKey: committeeKeys.all });
          navigate({ to: "/committee/$id/edit", params: { id: String(created.id) } });
        }} />
      </div>
    </div>
  );
}
