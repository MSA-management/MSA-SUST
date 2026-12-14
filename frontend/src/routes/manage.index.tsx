import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Building2,
  CalendarDays,
  CalendarPlus,
  CheckSquare,
  ChevronRight,
  FileCheck2,
  KeyRound,
  Landmark,
  ListChecks,
  Megaphone,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useStaffCounts } from "@/lib/staff";
import { ReviewBadge } from "@/components/msa/review-badge";
import { cn } from "@/lib/utils";
import { FEATURES } from "@/lib/features";

export const Route = createFileRoute("/manage/")({
  head: () => ({ meta: [{ title: "Dashboard — Mymensingh Student Association" }] }),
  component: Overview,
});

type HomeSummary = {
  stats: { members: number; eventsHeld: number; currentCommittee: string | null };
  upcomingEvents: { id: number }[];
};

/** Dashboard overview: what needs attention now, a few numbers, and shortcuts for the role. */
function Overview() {
  const { user } = useAuth();
  const counts = useStaffCounts();
  const home = useQuery({ queryKey: ["home"], queryFn: () => api<HomeSummary>("/home"), staleTime: 60_000 });
  if (!user) return null;
  const isAdmin = user.role === "admin";
  const stats = home.data?.stats;

  return (
    <div>
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {isAdmin
          ? "Approve submissions, look after member and staff accounts, and keep the lists tidy."
          : `Run events, verify payments${FEATURES.posts ? ", review posts" : ""} and prepare committees.`}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isAdmin ? (
          <>
            <Stat to="/manage/approvals" icon={CheckSquare} label="Waiting for approval" value={counts.approvals} urgent />
            <Stat to="/manage/users" icon={Users} label="Active members" value={stats?.members} />
            <Stat to="/events" icon={CalendarDays} label="Events held" value={stats?.eventsHeld} />
            <Stat to="/committee" icon={Landmark} label="Current committee" value={stats ? (stats.currentCommittee ?? "None") : undefined} />
          </>
        ) : (
          <>
            <Stat to="/manage/payments" icon={Wallet} label="Payments to verify" value={counts.payments} urgent />
            {FEATURES.posts ? (
              <Stat to="/manage/posts" icon={FileCheck2} label="Posts to review" value={counts.posts} urgent />
            ) : (
              <Stat to="/manage/password-requests" icon={KeyRound} label="Password requests" value={counts.passwordRequests} urgent />
            )}
            <Stat to="/events" icon={CalendarDays} label="Events held" value={stats?.eventsHeld} />
            <Stat to="/committee" icon={Landmark} label="Current committee" value={stats ? (stats.currentCommittee ?? "None") : undefined} />
          </>
        )}
      </div>

      <h2 className="mt-8 text-lg font-semibold">Quick actions</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {isAdmin ? (
          <>
            <Action to="/manage/approvals" icon={CheckSquare} title="Review approvals" text="Events, edits and committees" />
            <Action to="/manage/staff" icon={ShieldCheck} title="Create staff account" text="Email and password only" />
            <Action to="/manage/lists" icon={ListChecks} title="Edit lists" text="Departments, upazilas, posts" />
          </>
        ) : (
          <>
            <Action to="/events/new" icon={CalendarPlus} title="Create event" text="Sent to an admin for approval" />
            <Action to="/committee/new" icon={Building2} title="New committee" text="Sent to an admin for approval" />
            {FEATURES.announcements ? (
              <Action to="/manage/announcements" icon={Megaphone} title="Send announcement" text="Notifies every member" />
            ) : (
              <Action to="/manage/payments" icon={Wallet} title="Verify payments" text="Paid event registrations" />
            )}
          </>
        )}
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">{isAdmin ? "Events waiting for you" : "Your events in review"}</h2>
        <p className="text-sm text-muted-foreground">
          {isAdmin ? "New events and edits of live events." : "Waiting for approval, sent back, or with an edit waiting."}
        </p>
        {counts.loading ? (
          <div className="mt-4 h-24 animate-pulse rounded-lg border" />
        ) : !counts.eventsInReview.length ? (
          <p className="mt-4 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Nothing in review.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {counts.eventsInReview.map((e) => (
              <li key={e.id}>
                <Link
                  to="/events/$id"
                  params={{ id: String(e.id) }}
                  className="flex min-h-11 items-center gap-3 rounded-lg border p-4 hover:border-brand-blue"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{e.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {format(new Date(e.startsAt), "d MMM yyyy")} · {e.venue} · by {e.createdBy}
                    </p>
                  </div>
                  <ReviewBadge item={e} />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ to, icon: Icon, label, value, urgent }: {
  to: string; icon: typeof Users; label: string; value: number | string | undefined; urgent?: boolean;
}) {
  const hot = urgent && typeof value === "number" && value > 0;
  return (
    <Link
      to={to}
      className={cn(
        "card-hover rounded-lg border p-4",
        hot && "border-brand-red/40 bg-brand-red/5",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{label}</p>
        <Icon className={cn("size-4", hot ? "text-brand-red" : "text-brand-blue")} />
      </div>
      <p className={cn("mt-2 truncate text-2xl font-semibold", hot && "text-brand-red")}>{value ?? "–"}</p>
    </Link>
  );
}

function Action({ to, icon: Icon, title, text }: { to: string; icon: typeof Users; title: string; text: ReactNode }) {
  return (
    <Link to={to} className="group card-hover flex items-center gap-3 rounded-lg border p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brand-blue/10 text-brand-blue transition-colors group-hover:bg-brand-blue group-hover:text-white">
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
    </Link>
  );
}
