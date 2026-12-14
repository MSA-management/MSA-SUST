import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useInView } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ArrowRight,
  Users,
  Handshake,
  HeartHandshake,
  CalendarDays,
  Landmark,
  MapPin,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import heroImage from "@/assets/hero.jpg";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Connecting alumni, teachers, and students of Mymensingh in Sylhet. Explore the member directory, events, and executive committee.",
      },
      { property: "og:title", content: "Mymensingh Student Association — Sylhet Chapter" },
      {
        property: "og:description",
        content: "Connecting alumni, teachers, and students of Mymensingh in Sylhet.",
      },
    ],
  }),
  component: Index,
});

const OFFERINGS = [
  {
    icon: Handshake,
    title: "Networking",
    body: "Connect with fellow students and alumni from Mymensingh across universities and industries.",
  },
  {
    icon: HeartHandshake,
    title: "Mentorship",
    body: "Get guidance from seniors and professionals who've walked the same path before you.",
  },
  {
    icon: CalendarDays,
    title: "Events & Reunions",
    body: "Join reunions, workshops, and gatherings that keep the community connected year-round.",
  },
];

function Counter({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let frame = 0;
    const total = 48;
    const id = setInterval(() => {
      frame += 1;
      const p = 1 - Math.pow(1 - frame / total, 3);
      setValue(Math.round(to * p));
      if (frame >= total) clearInterval(id);
    }, 18);
    return () => clearInterval(id);
  }, [inView, to]);

  return (
    <span ref={ref}>
      {value.toLocaleString()}
      {suffix}
    </span>
  );
}

type HomeSummary = {
  stats: { members: number; eventsHeld: number; currentCommittee: string | null };
  upcomingEvents: {
    id: number;
    title: string;
    startsAt: string;
    endsAt: string;
    venue: string;
    coverUrl: string | null;
  }[];
};

function Index() {
  const { user } = useAuth();
  const home = useQuery({
    queryKey: ["home"],
    queryFn: () => api<HomeSummary>("/home"),
    staleTime: 60_000,
  });

  return (
    <div className="-mt-8 sm:-mt-10">
      <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
        <div className="flex flex-col items-start gap-5">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            Mymensingh Student Association
          </h1>
          <p className="max-w-md text-base text-muted-foreground">
            A community connecting students and alumni from Mymensingh across institutions, built
            on mentorship, shared roots, and support that lasts beyond graduation.
          </p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link
              to="/directory"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-input px-6 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-brand-blue hover:text-brand-blue hover:shadow-sm"
            >
              Explore Directory
            </Link>
            {!user && (
              <Link
                to="/auth"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-all hover:-translate-y-0.5 hover:opacity-90 hover:shadow-md"
              >
                Join Association
              </Link>
            )}
          </div>
        </div>

        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg">
          <img
            src={heroImage}
            alt="Members of the Mymensingh Student Association gathered together"
            width={1600}
            height={1000}
            className="size-full object-cover"
          />
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="mb-6 text-center text-2xl font-semibold">Who we are</h2>
          <div className="rounded-lg border bg-muted/60 p-6 sm:p-8">
            <p className="text-center text-base leading-relaxed text-muted-foreground">
              The Mymensingh Student Association is a non-profit community bringing together
              students and alumni who trace their roots to Mymensingh. We help members stay
              connected, support each other academically and professionally, and give back to our
              home district through mentorship, scholarships, and shared opportunity.
            </p>
          </div>
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-4 py-16 sm:grid-cols-3 sm:px-6">
          <Stat icon={Users} label="Members">
            {home.data ? <Counter to={home.data.stats.members} /> : "–"}
          </Stat>
          <Stat icon={CalendarDays} label="Events held">
            {home.data ? <Counter to={home.data.stats.eventsHeld} /> : "–"}
          </Stat>
          <Stat icon={Landmark} label="Current committee">
            {home.data ? (home.data.stats.currentCommittee ?? "Not announced") : "–"}
          </Stat>
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <h2 className="mb-10 text-center text-2xl font-semibold">What we do</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {OFFERINGS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="group card-hover rounded-lg border p-6">
                <div className="flex size-10 items-center justify-center rounded-md bg-brand-blue/10 text-brand-blue transition-colors group-hover:bg-brand-blue group-hover:text-white">
                  <Icon className="size-[18px]" />
                </div>
                <h3 className="mt-4 text-sm font-medium">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <UpcomingEvents events={home.data?.upcomingEvents} loading={home.isPending} />
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Users;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border py-8 text-center">
      <Icon className="size-[22px] text-brand-blue" />
      <p className="text-3xl font-semibold">{children}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

/** The next 3 published events (or ones still running). */
function UpcomingEvents({
  events,
  loading,
}: {
  events: HomeSummary["upcomingEvents"] | undefined;
  loading: boolean;
}) {
  return (
    <section className="border-t">
      <div className="mx-auto max-w-5xl px-4 pt-16 sm:px-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">Upcoming events</h2>
          <p className="mt-2 text-sm text-muted-foreground">The next gatherings on the calendar.</p>
        </div>
        <Button asChild variant="ghost" className="min-h-11 shrink-0 rounded-md">
          <Link to="/events">
            All events <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border bg-card" />
          ))}
        </div>
      ) : !events?.length ? (
        <p className="mt-6 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No upcoming events yet. Check back soon.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {events.map((e, i) => (
            <motion.article
              key={e.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.08, type: "spring", stiffness: 200, damping: 22 }}
              className="card-hover overflow-hidden rounded-lg border bg-card"
            >
              {e.coverUrl && (
                <img src={e.coverUrl} alt="" className="h-32 w-full object-cover" loading="lazy" />
              )}
              <div className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  {format(new Date(e.startsAt), "EEE, d MMM yyyy · h:mm a")}
                </p>
                <h3 className="mt-2 text-lg font-semibold leading-snug">{e.title}</h3>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-3.5 shrink-0" />{" "}
                  <span className="truncate">{e.venue}</span>
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      )}
      </div>
    </section>
  );
}
