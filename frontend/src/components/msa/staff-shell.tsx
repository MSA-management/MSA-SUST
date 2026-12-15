import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  CalendarDays,
  CheckSquare,
  FileCheck2,
  GraduationCap,
  KeyRound,
  Landmark,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  PieChart,
  ScrollText,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAuth, type Role, type User } from "@/lib/auth";
import { useStaffCounts } from "@/lib/staff";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "./notification-bell";
import { ThemeMenu } from "./site-header";
import { FEATURES, type Feature } from "@/lib/features";

type CountKey = "approvals" | "payments" | "posts" | "passwordRequests";
type Item = {
  to: string;
  label: string;
  icon: typeof Users;
  roles: Role[];
  count?: CountKey;
  exact?: boolean;
  feature?: Feature; // hidden while that feature is switched off
};

/** The panel's menu: each role sees only its own tools (plan.md, Module 9). */
const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "",
    items: [{ to: "/manage", label: "Overview", icon: LayoutDashboard, roles: ["moderator", "admin"], exact: true }],
  },
  {
    title: "Review",
    items: [
      { to: "/manage/approvals", label: "Approvals", icon: CheckSquare, roles: ["admin"], count: "approvals" },
      { to: "/manage/payments", label: "Payments", icon: Wallet, roles: ["moderator"], count: "payments" },
      { to: "/manage/posts", label: FEATURES.blogs ? "Blogs & achievements" : "Achievements", icon: FileCheck2, roles: ["moderator"], count: "posts", feature: "posts" },
    ],
  },
  {
    title: "Events & committee",
    items: [
      { to: "/events", label: "All events", icon: CalendarDays, roles: ["moderator", "admin"] },
      { to: "/committee", label: "Committees", icon: Landmark, roles: ["moderator", "admin"] },
    ],
  },
  {
    title: "People",
    items: [
      { to: "/manage/users", label: "Members", icon: Users, roles: ["moderator", "admin"] },
      { to: "/manage/password-requests", label: "Password requests", icon: KeyRound, roles: ["moderator", "admin"], count: "passwordRequests" },
      { to: "/manage/staff", label: "Staff accounts", icon: ShieldCheck, roles: ["admin"] },
      { to: "/manage/advisors", label: "Advisors", icon: GraduationCap, roles: ["admin"] },
      { to: "/manage/demographics", label: "Demographics", icon: PieChart, roles: ["admin"] },
    ],
  },
  {
    title: "Communication & records",
    items: [
      { to: "/manage/announcements", label: "Announcements", icon: Megaphone, roles: ["moderator", "admin"], feature: "announcements" },
      { to: "/manage/audit", label: "Audit log", icon: ScrollText, roles: ["moderator", "admin"] },
      { to: "/manage/lists", label: "Lists", icon: ListChecks, roles: ["admin"] },
    ],
  },
];

/**
 * The whole screen for moderators and admins: a management sidebar and the page, with no
 * public navigation bar or footer. On phones the sidebar opens from a small top bar.
 */
export function StaffShell({ user, children }: { user: User; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-screen bg-background lg:flex">
      <div className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background px-2 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Menu"
          aria-expanded={open}
          className="size-11 rounded-md"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
        <PanelTitle user={user} />
        <div className="ml-auto">
          <NotificationBell />
        </div>
      </div>

      {open && <div className="fixed inset-0 top-14 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={cn(
          "fixed bottom-0 left-0 top-14 z-40 w-72 flex-col border-r bg-background",
          "lg:sticky lg:top-0 lg:z-auto lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:bg-muted/40",
          open ? "flex" : "hidden",
        )}
      >
        <div className="hidden items-center gap-2 border-b px-4 py-3 lg:flex">
          <PanelTitle user={user} />
          <div className="ml-auto">
            <NotificationBell />
          </div>
        </div>
        <Sidebar role={user.role} />
        <AccountBar user={user} />
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}

function PanelTitle({ user }: { user: User }) {
  return (
    <Link to="/manage" className="flex min-w-0 items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
        <ShieldCheck className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight">
          {user.role === "admin" ? "Admin panel" : "Moderator panel"}
        </span>
        <span className="block truncate text-xs text-muted-foreground">Mymensingh Student Association</span>
      </span>
    </Link>
  );
}

function Sidebar({ role }: { role: Role }) {
  const counts = useStaffCounts();
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role) && (!i.feature || FEATURES[i.feature])) })).filter(
    (g) => g.items.length,
  );
  return (
    <nav aria-label="Dashboard" className="flex-1 overflow-y-auto p-2">
      {groups.map((g) => (
        <div key={g.title || "top"} className="mb-2">
          {g.title && (
            <p className="px-2 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {g.title}
            </p>
          )}
          {g.items.map((item) => (
            <PanelLink key={item.to} item={item} count={item.count ? counts[item.count] : 0} />
          ))}
        </div>
      ))}
    </nav>
  );
}

function PanelLink({ item, count }: { item: Item; count: number }) {
  return (
    <Link
      to={item.to}
      activeOptions={{ exact: item.exact ?? false }}
      activeProps={{ className: "bg-background text-brand-blue shadow-sm" }}
      inactiveProps={{ className: "text-muted-foreground hover:bg-background hover:text-foreground" }}
      className="flex min-h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium"
    >
      <item.icon className="size-4 shrink-0" />
      <span className="flex-1">{item.label}</span>
      {count > 0 && (
        <span className="rounded-full bg-brand-red px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
          {count}
        </span>
      )}
    </Link>
  );
}

/** Bottom of the sidebar: who is signed in, account settings, theme and sign out. */
function AccountBar({ user }: { user: User }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const signOut = async () => {
    try {
      await logout();
      navigate({ to: "/auth" });
    } catch {
      toast.error("Could not sign out. Try again.");
    }
  };
  return (
    <div className="border-t p-2">
      <p className="truncate px-3 pt-1 text-xs text-muted-foreground">
        Signed in as <span className="font-medium text-foreground">{user.fullName}</span>
      </p>
      <div className="mt-1 flex items-center gap-1">
        <Link
          to="/profile"
          activeProps={{ className: "bg-background text-brand-blue" }}
          inactiveProps={{ className: "text-muted-foreground hover:bg-background hover:text-foreground" }}
          className="flex min-h-10 flex-1 items-center gap-2 rounded-md px-3 text-sm font-medium"
        >
          <UserCog className="size-4" /> Account
        </Link>
        <ThemeMenu />
        <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" className="size-11 rounded-md" onClick={signOut}>
          <LogOut className="size-4" />
        </Button>
      </div>
    </div>
  );
}
