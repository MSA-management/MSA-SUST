import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCommittee, useCommitteeSessions } from "@/lib/people";
import { CommitteeView } from "@/components/msa/committee-view";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Search = { session?: number };

export const Route = createFileRoute("/committee/")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const n = Number(s["session"]);
    return Number.isInteger(n) && n > 0 ? { session: n } : {};
  },
  head: () => ({ meta: [{ title: "Committee — Mymensingh Student Association" }] }),
  component: CommitteePage,
});

function CommitteePage() {
  const { session } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user } = useAuth();
  const sessions = useCommitteeSessions();
  const current = sessions.data?.find((s) => s.isCurrent) ?? sessions.data?.[0];
  const selectedId = session ?? current?.id ?? null;
  const committee = useCommittee(selectedId);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold sm:text-3xl">Executive Committee</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {committee.data ? `Session ${committee.data.name}${committee.data.isCurrent ? " · current" : ""}` : "The association's elected leadership."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!!sessions.data?.length && (
            <Select value={selectedId ? String(selectedId) : ""} onValueChange={(v) => navigate({ search: { session: Number(v) } })}>
              <SelectTrigger aria-label="Committee session" className="min-h-11 w-44 rounded-xl"><SelectValue placeholder="Session" /></SelectTrigger>
              <SelectContent>
                {sessions.data.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.name}{s.isCurrent ? " (current)" : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {user?.role === "moderator" && (
            <Button asChild className="min-h-11 rounded-xl"><Link to="/committee/new"><Plus className="size-4" /> New committee</Link></Button>
          )}
        </div>
      </header>

      {sessions.isPending || (selectedId && committee.isPending) ? (
        <div className="mt-8 grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-56 animate-pulse rounded-2xl border bg-card" />)}</div>
      ) : !selectedId ? (
        <p className="mt-8 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">No committee has been published yet.</p>
      ) : committee.isError ? (
        <p className="mt-8 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {committee.error instanceof ApiError && committee.error.status === 404 ? "This committee isn't available." : "The committee couldn't be loaded."}
        </p>
      ) : (
        <CommitteeView committee={committee.data!} />
      )}
    </div>
  );
}

