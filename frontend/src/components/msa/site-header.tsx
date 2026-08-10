import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "motion/react";
import { Bell, Moon, Sun, Menu, X, GraduationCap, UserRound, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { useMsa } from "@/lib/msa-store";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/directory", label: "Directory" },
  { to: "/events", label: "Events" },
  { to: "/gallery", label: "Gallery" },
  { to: "/committee", label: "Committee" },
  { to: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  const { theme, toggleTheme, notifications, unread, markAllRead, signedIn } = useMsa();
  const [mobile, setMobile] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-5">
      <div className="glass mx-auto flex max-w-6xl items-center gap-3 rounded-2xl px-3 py-2.5 shadow-[0_10px_40px_-24px_var(--glow)] sm:px-4">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <GraduationCap className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold leading-tight tracking-tight">
              Mymensingh Student Association
            </span>
            <span className="hidden text-[11px] text-muted-foreground sm:block">
              Sylhet Chapter
            </span>
          </span>
        </Link>

        <nav className="ml-auto hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              activeProps={{ className: "bg-accent text-accent-foreground" }}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle theme"
            onClick={toggleTheme}
            className="rounded-xl"
          >
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>

          <Sheet onOpenChange={(o) => o && setTimeout(markAllRead, 1200)}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Notifications" className="relative rounded-xl">
                <Bell className="size-4" />
                <AnimatePresence>
                  {unread > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      transition={{ type: "spring", stiffness: 500, damping: 22 }}
                      className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground"
                    >
                      {unread}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Button>
            </SheetTrigger>
            <SheetContent className="w-full border-l backdrop-blur-xl sm:max-w-sm">
              <SheetHeader>
                <SheetTitle>Notifications</SheetTitle>
              </SheetHeader>
              <div className="space-y-2 overflow-y-auto px-4 pb-6">
                {notifications.map((n, i) => (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04, type: "spring", stiffness: 260, damping: 24 }}
                    className={cn(
                      "rounded-xl border p-3",
                      n.read ? "bg-card/40" : "border-primary/40 bg-primary/5",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{n.title}</p>
                      {!n.read && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{n.body}</p>
                    <p className="mt-2 text-[11px] text-muted-foreground">{n.time}</p>
                  </motion.div>
                ))}
                {notifications.length === 0 && (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    You're all caught up.
                  </p>
                )}
              </div>
            </SheetContent>
          </Sheet>

          {signedIn ? (
            <Button asChild variant="secondary" className="rounded-xl">
              <Link to="/profile">
                <UserRound className="size-4" /> Profile
              </Link>
            </Button>
          ) : (
            <Button asChild className="rounded-xl">
              <Link to="/auth">Sign In</Link>
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            aria-label="Menu"
            className="rounded-xl lg:hidden"
            onClick={() => setMobile((m) => !m)}
          >
            {mobile ? <X className="size-4" /> : <Menu className="size-4" />}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {mobile && (
          <motion.nav
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
            className="glass mx-auto mt-2 grid max-w-6xl gap-1 rounded-2xl p-2 lg:hidden"
          >
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobile(false)}
                activeOptions={{ exact: item.to === "/" }}
                activeProps={{ className: "bg-accent text-accent-foreground" }}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium"
              >
                {item.label}
                <Check className="size-3.5 opacity-0" />
              </Link>
            ))}
            <Badge variant="secondary" className="mx-3 my-1 w-fit">
              Sylhet Chapter
            </Badge>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}