import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { eventKeys, taka } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events/$id/budget")({
  head: () => ({ meta: [{ title: "Event budget — Mymensingh Student Association" }] }),
  component: BudgetPage,
});

type BudgetType = "income" | "expense";
type Totals = { income: number; expense: number; balance: number };
type Item = {
  id: number;
  type: BudgetType;
  planned: boolean;
  segmentId: number | null;
  category: string;
  amount: number;
  note: string | null;
  addedBy: string;
  createdAt: string;
};
type SegmentShare = { id: number; name: string; budget: number | null; spent: number };
type Budget = {
  event: { id: number; title: string; startsAt: string };
  access: "all" | "read" | "segment";
  headOf: number | null;
  items: Item[];
  segments: SegmentShare[];
  plan: Totals | null;
  actual: Totals | null;
  registrations: { count: number; fee: number; amount: number } | null; // automatic income
  categories: { type: BudgetType; category: string; planned: number; actual: number }[];
};

const TYPE_STYLE: Record<BudgetType, string> = {
  income: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  expense: "bg-brand-red/10 text-brand-red",
};
const good = "text-emerald-600 dark:text-emerald-400";

/**
 * Event budget: the plan, what actually came in and went out, and each segment's share.
 * Moderators and conveners edit everything (only they add income), admins read, segment leaders
 * record their own segment's spending. Registration fees are counted as income automatically.
 */
function BudgetPage() {
  const { id } = Route.useParams();
  const eventId = Number(id);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const budget = useQuery({
    queryKey: eventKeys.budget(eventId),
    queryFn: () => api<Budget>(`/events/${eventId}/budget`),
    enabled: !!user,
    retry: false,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: eventKeys.budget(eventId) });

  const b = budget.data;
  const canEdit = b?.access === "all" || b?.access === "segment";

  // The line being edited; the form below switches to "Edit line" for it.
  const [editing, setEditing] = useState<Item | null>(null);
  const edit = (item: Item) => {
    setEditing(item);
    requestAnimationFrame(() => document.getElementById("budget-line-form")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  const remove = async (item: Item) => {
    if (!window.confirm(`Remove "${item.category}" (${taka(item.amount)})?`)) return;
    try {
      await api(`/events/${eventId}/budget/${item.id}`, "DELETE");
      toast.success("Removed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not remove");
    }
    await refresh();
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6">
      <Link
        to="/events/$id"
        params={{ id }}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">
        {b?.access === "segment" ? `${b.segments[0]?.name ?? "Segment"} budget` : "Budget planning"}
      </h1>
      {b && (
        <p className="mt-1 text-sm text-muted-foreground">
          {b.event.title} · {format(new Date(b.event.startsAt), "d MMM yyyy")}
          {b.access === "read" && " · read only"}
        </p>
      )}

      {!user || (budget.error instanceof ApiError && budget.error.status === 403) ? (
        <p className="mt-6 rounded-lg border p-6 text-sm text-muted-foreground">
          Only the organisers can see this budget.
        </p>
      ) : budget.isPending ? (
        <div className="mt-6 h-40 animate-pulse rounded-lg border" />
      ) : budget.isError || !b ? (
        <p className="mt-6 text-sm text-destructive">Could not load the budget.</p>
      ) : (
        <>
          {b.plan && b.actual && <Summary plan={b.plan} actual={b.actual} />}
          {b.categories.length > 0 && <CategoryTable rows={b.categories} />}
          {b.segments.length > 0 && <Segments segments={b.segments} />}

          {b.access !== "segment" && (
            <Lines title="Plan" empty="No planned lines yet. Start by listing what you expect to spend and raise." items={b.items.filter((i) => i.planned)} segments={b.segments} onRemove={canEdit ? remove : undefined} onEdit={canEdit ? edit : undefined} />
          )}
          <Lines
            title={b.access === "segment" ? "Spending" : "Actual income and spending"}
            empty="Nothing recorded yet."
            items={b.items.filter((i) => !i.planned)}
            segments={b.segments}
            onRemove={canEdit ? remove : undefined}
            onEdit={canEdit ? edit : undefined}
            showSegment={b.access !== "segment"}
            registrations={b.registrations}
          />

          {canEdit && (
            <LineForm
              key={editing?.id ?? "new"}
              budget={b}
              editing={editing}
              onDone={async () => {
                setEditing(null);
                await refresh();
              }}
              onCancel={() => setEditing(null)}
            />
          )}
        </>
      )}
    </div>
  );
}

function Summary({ plan, actual }: { plan: Totals; actual: Totals }) {
  const balance = (n: number) => `${taka(Math.abs(n))}${n < 0 ? " deficit" : n > 0 ? " surplus" : ""}`;
  const rows = [
    { label: "Plan", t: plan },
    { label: "Actual", t: actual },
  ];
  return (
    <div className="mt-6 overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[28rem] text-sm">
        <thead className="bg-secondary/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium" />
            <th className="px-3 py-2 font-medium">Income</th>
            <th className="px-3 py-2 font-medium">Expense</th>
            <th className="px-3 py-2 font-medium">Balance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, t }) => (
            <tr key={label} className="border-t">
              <th className="px-3 py-2 text-left font-medium">{label}</th>
              <td className={cn("px-3 py-2 tabular-nums", good)}>{taka(t.income)}</td>
              <td className="px-3 py-2 tabular-nums text-brand-red">{taka(t.expense)}</td>
              <td className={cn("px-3 py-2 font-semibold tabular-nums", t.balance < 0 ? "text-brand-red" : good)}>
                {balance(t.balance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryTable({ rows }: { rows: Budget["categories"] }) {
  return (
    <section className="mt-6">
      <h2 className="text-sm font-semibold">Planned vs actual by category</h2>
      <div className="mt-2 overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[32rem] text-sm">
          <thead className="bg-secondary/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Category</th>
              <th className="px-3 py-2 font-medium">Planned</th>
              <th className="px-3 py-2 font-medium">Actual</th>
              <th className="px-3 py-2 font-medium">Difference</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const diff = r.actual - r.planned;
              // Spending more than planned, or raising less, is bad news.
              const bad = r.type === "expense" ? diff > 0 : diff < 0;
              return (
                <tr key={`${r.type}:${r.category}`} className="border-t">
                  <td className="px-3 py-2">
                    <span className={cn("mr-2 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", TYPE_STYLE[r.type])}>{r.type}</span>
                    {r.category}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{r.planned ? taka(r.planned) : "—"}</td>
                  <td className="px-3 py-2 tabular-nums">{taka(r.actual)}</td>
                  <td className={cn("px-3 py-2 tabular-nums", diff === 0 ? "text-muted-foreground" : bad ? "text-brand-red" : good)}>
                    {diff === 0 ? "on plan" : `${diff > 0 ? "+" : "−"}${taka(Math.abs(diff))}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Segments({ segments }: { segments: SegmentShare[] }) {
  return (
    <section className="mt-6">
      <h2 className="text-sm font-semibold">Segment shares</h2>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {segments.map((s) => {
          const over = s.budget !== null && s.spent > s.budget;
          const pct = s.budget ? Math.min(100, (s.spent / s.budget) * 100) : 0;
          return (
            <div key={s.id} className="rounded-lg border p-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground">
                  {s.budget === null ? "no share set" : `share ${taka(s.budget)}`}
                </p>
              </div>
              {s.budget !== null && (
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
                  <div className={cn("h-full rounded-full", over ? "bg-brand-red" : "bg-brand-blue")} style={{ width: `${pct}%` }} />
                </div>
              )}
              <p className={cn("mt-1.5 text-xs", over ? "text-brand-red" : "text-muted-foreground")}>
                Spent {taka(s.spent)}
                {s.budget !== null && (over ? ` · ${taka(s.spent - s.budget)} over` : ` · ${taka(s.budget - s.spent)} left`)}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Lines({
  title,
  empty,
  items,
  segments,
  onRemove,
  onEdit,
  showSegment = true,
  registrations = null,
}: {
  showSegment?: boolean;
  registrations?: Budget["registrations"];
  title: string;
  empty: string;
  items: Item[];
  segments: SegmentShare[];
  onRemove: ((item: Item) => void) | undefined;
  onEdit?: ((item: Item) => void) | undefined;
}) {
  return (
    <section className="mt-6">
      <h2 className="text-sm font-semibold">{title}</h2>
      {registrations !== null && registrations.fee > 0 && (
        <div className="mt-2 flex items-center justify-between gap-3 rounded-md border border-dashed bg-secondary/30 px-3 py-2 text-sm">
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", TYPE_STYLE.income)}>income</span>
              <span className="font-medium">Registration fees</span>
              <span className="text-[11px] text-muted-foreground">automatic</span>
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {registrations.count} confirmed × {taka(registrations.fee)}
            </span>
          </span>
          <span className="pr-3 font-medium tabular-nums">{taka(registrations.amount)}</span>
        </div>
      )}
      {items.length === 0 ? (
        <p className="mt-2 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", TYPE_STYLE[item.type])}>
                    {item.type}
                  </span>
                  <span className="font-medium">{item.category}</span>
                  {item.segmentId && showSegment && (
                    <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[11px] font-medium text-brand-blue">
                      {segments.find((s) => s.id === item.segmentId)?.name}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {item.note && <>{item.note} · </>}
                  {item.addedBy}, {format(new Date(item.createdAt), "d MMM")}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <span className="font-medium tabular-nums">{taka(item.amount)}</span>
                {onEdit && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${item.category}`}
                    className="size-11 text-muted-foreground hover:text-brand-blue"
                    onClick={() => onEdit(item)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                )}
                {onRemove && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${item.category}`}
                    className="size-11 text-muted-foreground hover:text-brand-red"
                    onClick={() => onRemove(item)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Adds a line, or with `editing` changes that line (same fields, saved with PUT). */
function LineForm({
  budget: b,
  editing,
  onDone,
  onCancel,
}: {
  budget: Budget;
  editing: Item | null;
  onDone: () => Promise<unknown>;
  onCancel: () => void;
}) {
  const head = b.access === "segment";
  const [planned, setPlanned] = useState(editing?.planned ?? false);
  const [type, setType] = useState<BudgetType>(editing?.type ?? "expense");
  const [segmentId, setSegmentId] = useState<number | null>(editing ? editing.segmentId : head ? b.headOf : null);
  const [category, setCategory] = useState(editing?.category ?? "");
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [note, setNote] = useState(editing?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const segmentAllowed = !planned && type === "expense";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const body = {
        planned,
        type,
        segmentId: segmentAllowed ? segmentId : null,
        category,
        amount: Number(amount),
        note,
      };
      if (editing) {
        await api(`/events/${b.event.id}/budget/${editing.id}`, "PUT", body);
        toast.success("Line updated");
      } else {
        await api(`/events/${b.event.id}/budget`, "POST", body);
        setCategory("");
        setAmount("");
        setNote("");
      }
      await onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : editing ? "Could not save" : "Could not add");
    } finally {
      setBusy(false);
    }
  };

  // Suggest existing categories so plan and actual lines match up.
  const categories = [...new Set(b.items.map((i) => i.category))];

  return (
    <form id="budget-line-form" onSubmit={submit} className={cn("mt-6 rounded-lg border p-4", editing && "border-brand-blue")}>
      <h2 className="text-sm font-medium">
        {editing ? `Edit line: ${editing.category}` : head ? "Record spending" : "Add a line"}
      </h2>
      {!head && (
        <div className="mt-3 inline-flex rounded-md border p-0.5" role="radiogroup" aria-label="Plan or actual">
          {[
            { v: true, label: "Plan" },
            { v: false, label: "Actual" },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={planned === o.v}
              onClick={() => setPlanned(o.v)}
              className={cn("min-h-9 rounded px-4 text-sm", planned === o.v ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {!head && (
          <div className="space-y-1.5">
            <Label htmlFor="b-type">Type</Label>
            <select
              id="b-type"
              value={type}
              onChange={(e) => setType(e.target.value as BudgetType)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="b-category">Category</Label>
          <Input
            id="b-category"
            required
            minLength={2}
            maxLength={100}
            list="b-categories"
            placeholder="e.g. Food, Donation, Sponsor"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-11"
          />
          <datalist id="b-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          {errors["category"] && <p className="text-xs text-destructive">{errors["category"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="b-amount">Amount (৳)</Label>
          <Input
            id="b-amount"
            type="number"
            required
            min={1}
            step={1}
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-11"
          />
          {errors["amount"] && <p className="text-xs text-destructive">{errors["amount"]}</p>}
        </div>
        {!head && segmentAllowed && b.segments.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="b-segment">Spent by segment</Label>
            <select
              id="b-segment"
              value={segmentId ?? ""}
              onChange={(e) => setSegmentId(e.target.value ? Number(e.target.value) : null)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">None</option>
              {b.segments.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {errors["segmentId"] && <p className="text-xs text-destructive">{errors["segmentId"]}</p>}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="b-note">Note (optional)</Label>
          <Input id="b-note" maxLength={300} placeholder="e.g. Paid to Hotel Amir, receipt #12" value={note} onChange={(e) => setNote(e.target.value)} className="h-11" />
        </div>
        {editing && (
          <Button type="button" variant="outline" onClick={onCancel} className="h-11 rounded-md">
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={busy} className="h-11 rounded-md">
          {busy ? <Loader2 className="size-4 animate-spin" /> : editing ? <Pencil className="size-4" /> : <Plus className="size-4" />}
          {editing ? "Save changes" : "Add"}
        </Button>
      </div>
    </form>
  );
}
