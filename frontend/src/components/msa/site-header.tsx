import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Monitor, Moon, Sun, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "./notification-bell";
import { missingProfileFields, useAuth } from "@/lib/auth";
import { useTheme, type ThemePreference } from "@/lib/theme";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { avatarFor } from "@/lib/msa-data";
import { cn } from "@/lib/utils";
import { FEATURES } from "@/lib/features";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/directory", label: "Directory" },
  { to: "/events", label: "Events" },
  { to: "/committee", label: "Committee" },
] as const;

/** Less-used pages, grouped under "More" so the bar stays light. Hidden while switched off. */
const MORE = FEATURES.posts
  ? ([
      { to: "/achievements", label: "Achievements" },
      { to: "/blogs", label: "Blogs" },
    ] as const)
  : [];

const linkClass = "text-sm font-medium transition-colors";
const active = { className: "text-brand-blue" };
const inactive = { className: "text-muted-foreground hover:text-foreground" };

/** The public navigation bar for visitors and members (staff get StaffShell instead). */
export function SiteHeader() {
  const { user } = useAuth();
  const [mobile, setMobile] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const inMore = MORE.some((m) => pathname.startsWith(m.to)) || pathname.startsWith("/posts");
  const isMember = user?.role === "member";

  return (
    <header className="sticky top-0 z-50 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link
          to="/"
          aria-label="Mymensingh Student Association, home"
          className="flex min-w-0 flex-wrap items-center gap-x-1 text-sm font-semibold leading-tight sm:shrink-0 sm:flex-nowrap sm:whitespace-nowrap sm:text-lg"
        >
          <span className="text-brand-blue">Mymensingh</span>
          <span className="text-muted-foreground">Student</span>
          <span className="text-brand-red">Association</span>
        </Link>

        <nav className="ml-auto hidden items-center gap-5 pl-4 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              activeProps={active}
              inactiveProps={inactive}
              className={linkClass}
            >
              {item.label}
            </Link>
          ))}
          {MORE.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(
                  linkClass,
                  "inline-flex items-center gap-1 outline-none",
                  inMore ? "text-brand-blue" : "text-muted-foreground hover:text-foreground",
                )}
              >
                More <ChevronDown className="size-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {MORE.map((m) => (
                  <DropdownMenuItem key={m.to} asChild className="min-h-10">
                    <Link to={m.to}>{m.label}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-2">
          <div className="hidden sm:block">
            <ThemeMenu />
          </div>

          <NotificationBell />

          {user ? (
            <ProfileButton
              photoUrl={user.photoUrl}
              name={user.fullName}
              incomplete={isMember && missingProfileFields(user).length > 0}
            />
          ) : (
            <Button asChild className="hidden rounded-md sm:inline-flex">
              <Link to="/auth">Sign In / Sign Up</Link>
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            aria-label="Menu"
            aria-expanded={mobile}
            className="size-11 rounded-md lg:hidden"
            onClick={() => setMobile((m) => !m)}
          >
            {mobile ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {mobile && (
        <nav className="border-t px-4 pb-4 lg:hidden">
          <div className="mx-auto flex max-w-6xl flex-col pt-2">
            {NAV.map((item) => (
              <MobileLink key={item.to} to={item.to} label={item.label} onClick={() => setMobile(false)} />
            ))}
            {MORE.length > 0 && (
              <p className="mt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">More</p>
            )}
            {MORE.map((item) => (
              <MobileLink key={item.to} to={item.to} label={item.label} onClick={() => setMobile(false)} />
            ))}
            <div className="flex items-center justify-between pt-2 sm:hidden">
              <ThemeMenu />
              {!user && (
                <Button asChild className="rounded-md">
                  <Link to="/auth" onClick={() => setMobile(false)}>
                    Sign In / Sign Up
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

function MobileLink({ to, label, onClick }: { to: (typeof NAV | typeof MORE)[number]["to"]; label: string; onClick: () => void }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      activeOptions={{ exact: to === "/" }}
      activeProps={{ className: "text-brand-blue" }}
      inactiveProps={{ className: "text-muted-foreground" }}
      className="flex min-h-11 items-center text-sm font-medium"
    >
      {label}
    </Link>
  );
}

/**
 * Link to the member's profile. A dashed ring around the photo means the profile is
 * incomplete (photo, bio, profession or address missing); it disappears once complete.
 */
function ProfileButton({
  photoUrl,
  name,
  incomplete,
}: {
  photoUrl: string | null;
  name: string;
  incomplete: boolean;
}) {
  return (
    <Link
      to="/profile"
      aria-label={incomplete ? "Your profile (incomplete)" : "Your profile"}
      title={incomplete ? "Complete your profile" : "Your profile"}
      className="grid size-11 place-items-center rounded-full"
    >
      <span
        className={cn(
          "grid size-10 place-items-center rounded-full p-0.5",
          incomplete && "border-2 border-dashed border-primary",
        )}
      >
        <img
          src={photoUrl ?? avatarFor(name)}
          alt=""
          className="size-full rounded-full bg-secondary object-cover"
        />
      </span>
    </Link>
  );
}

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/** Light / Dark / System picker. The icon shows what is on screen now. */
export function ThemeMenu() {
  const { preference, resolved, setPreference } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Theme" className="size-11 rounded-md">
          {resolved === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={preference}
          onValueChange={(v) => setPreference(v as ThemePreference)}
        >
          {THEME_OPTIONS.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value} className="min-h-10 gap-2">
              <o.icon className="size-4" /> {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
