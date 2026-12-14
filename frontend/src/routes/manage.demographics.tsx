import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { StaffPage } from "@/components/msa/staff-page";

export const Route = createFileRoute("/manage/demographics")({
  head: () => ({ meta: [{ title: "Demographics — Mymensingh Student Association" }] }),
  component: () => (
    <StaffPage title="Demographics" allow="admin" intro="Active members only; suspended and deleted accounts are left out.">
      <Demographics />
    </StaffPage>
  ),
});

type Bucket = { label: string; count: number };
type Data = { total: number; byDepartment: Bucket[]; bySession: Bucket[]; byUpazila: Bucket[] };

function Demographics() {
  const data = useQuery({ queryKey: ["admin", "demographics"], queryFn: () => api<Data>("/admin/demographics") });
  if (data.isPending) return <div className="h-40 animate-pulse rounded-2xl border bg-card" />;
  if (data.isError) return <p className="text-sm text-muted-foreground">Couldn't load the numbers.</p>;
  const d = data.data;
  return (
    <div className="space-y-6">
      <p className="text-4xl font-semibold tracking-tight">{d.total.toLocaleString()} <span className="text-base font-medium text-muted-foreground">active members</span></p>
      <div className="grid gap-6 lg:grid-cols-3">
        <Bars title="By department" rows={d.byDepartment} />
        <Bars title="By session" rows={d.bySession} />
        <Bars title="By upazila" rows={d.byUpazila} />
      </div>
    </div>
  );
}

/** A simple horizontal bar chart: label, bar scaled to the largest value, count. */
function Bars({ title, rows }: { title: string; rows: Bucket[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="rounded-3xl border bg-card p-5">
      <h2 className="font-bold">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No data yet.</p> : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex justify-between gap-2 text-sm"><span className="truncate">{r.label}</span><span className="tabular-nums text-muted-foreground">{r.count}</span></div>
              <div className="mt-1 h-2 rounded-full bg-secondary" role="presentation">
                <div className="h-2 rounded-full bg-primary" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
