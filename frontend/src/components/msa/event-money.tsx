import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { eventKeys, taka, useTeam, type EventDetail } from "@/lib/events";
import { cn } from "@/lib/utils";

type Totals = { income: number; expense: number; balance: number };
type MoneySummary = {
  access: "all" | "read" | "segment";
  plan: Totals | null;
  actual: Totals | null;
  registrations: { count: number; fee: number; amount: number } | null;
};

/**
 * Money at a glance on the event page, for moderators, admins and the event's conveners:
 * total income (registration fees are counted automatically), expenses and what is left.
 */
export function EventMoney({ event: e }: { event: EventDetail }) {
  const { user } = useAuth();
  const staff = user?.role === "moderator" || user?.role === "admin";
  const team = useTeam(e.id);
  const allowed = staff || !!team.data?.iAmConvener;
  const money = useQuery({
    queryKey: eventKeys.budget(e.id),
    queryFn: () => api<MoneySummary>(`/events/${e.id}/budget`),
    enabled: allowed,
    retry: false,
  });

  const m = money.data;
  if (!allowed || !m?.actual) return null;
  const fees = m.registrations?.amount ?? 0;
  const otherIncome = m.actual.income - fees;

  return (
    <section className="rounded-3xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Wallet className="size-4 text-primary" /> Money
        </h2>
        <Link
          to="/events/$id/budget"
          params={{ id: String(e.id) }}
          className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-brand-blue hover:underline"
        >
          {m.access === "all" ? "Income & expenses" : "Full budget"} <ArrowRight className="size-4" />
        </Link>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Tile label="Total income" value={taka(m.actual.income)} tone="good" icon={<TrendingUp className="size-4" />}>
          {m.registrations && m.registrations.fee > 0 ? (
            <>
              Fees {taka(fees)} ({m.registrations.count} paid) · other {taka(otherIncome)}
            </>
          ) : (
            <>Donations and other income</>
          )}
        </Tile>
        <Tile label="Expenses" value={taka(m.actual.expense)} tone="bad" icon={<TrendingDown className="size-4" />}>
          {m.plan && m.plan.expense > 0 ? <>Planned {taka(m.plan.expense)}</> : <>Recorded so far</>}
        </Tile>
        <Tile
          label={m.actual.balance < 0 ? "Deficit" : "In hand"}
          value={taka(Math.abs(m.actual.balance))}
          tone={m.actual.balance < 0 ? "bad" : "good"}
        >
          Income minus expenses
        </Tile>
      </div>
    </section>
  );
}

function Tile({
  label,
  value,
  tone,
  icon,
  children,
}: {
  label: string;
  value: string;
  tone: "good" | "bad";
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-background/50 p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon} {label}
      </p>
      <p
        className={cn(
          "mt-1 text-xl font-semibold tabular-nums",
          tone === "good" ? "text-emerald-600 dark:text-emerald-400" : "text-brand-red",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{children}</p>
    </div>
  );
}
