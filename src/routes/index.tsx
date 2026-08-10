import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Users, HeartHandshake, CalendarDays, Sparkles } from "lucide-react";
import heroImage from "@/assets/hero.jpg";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Connecting alumni, teachers, and students of Mymensingh in Sylhet. Explore the member directory, events, gallery, and executive committee.",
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

const PROGRAMS = [
  {
    icon: Users,
    title: "Annual Reunions",
    body: "Yearly gatherings that bring every batch back together for one evening in Sylhet.",
  },
  {
    icon: HeartHandshake,
    title: "Mentorship Network",
    body: "Alumni pair up with current students for career guidance, referrals, and mock interviews.",
  },
  {
    icon: Sparkles,
    title: "Student Support Fund",
    body: "Need-based scholarships, exam kits, and emergency support for members far from home.",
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

function Index() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="relative overflow-hidden rounded-3xl border">
        <img
          src={heroImage}
          alt="Members of the Mymensingh Student Association gathered at an auditorium event"
          width={1600}
          height={1000}
          className="h-[26rem] w-full object-cover object-top sm:h-[32rem]"
        />
        <div className="absolute inset-0 bg-linear-to-t from-background via-background/80 to-background/20" />
        <div className="absolute inset-0 flex items-end p-6 sm:p-12">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
            className="max-w-2xl"
          >
            <Badge variant="secondary" className="mb-4 rounded-full">
              Sylhet Chapter · Est. 1998
            </Badge>
            <h1 className="text-gradient text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Uniting Generations, Unlocking Legacies
            </h1>
            <p className="mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
              A sanctuary where Mymensingh roots blossom on Sylhet soil. Step into a living
              directory, relive captured moments, track upcoming gatherings, and connect with the
              stewards of our story.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-xl">
                <Link to="/directory">
                  Explore Directory <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-xl">
                <Link to="/auth">Join Association</Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-bold tracking-tight">Program highlights</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          What the association runs for its members each year.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {PROGRAMS.map((p, i) => (
            <motion.article
              key={p.title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.08, type: "spring", stiffness: 200, damping: 22 }}
              className="card-hover rounded-2xl border bg-card p-6"
            >
              <span className="grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground">
                <p.icon className="size-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
            </motion.article>
          ))}
        </div>
      </section>

      <section className="mt-16 grid gap-4 rounded-3xl border bg-card p-8 sm:grid-cols-3">
        {[
          { label: "Total Members", value: 1240, icon: Users },
          { label: "Alumni Network", value: 486, icon: HeartHandshake },
          { label: "Events Hosted", value: 132, icon: CalendarDays },
        ].map((s) => (
          <div key={s.label} className="text-center">
            <s.icon className="mx-auto size-5 text-primary" />
            <p className="mt-3 text-4xl font-extrabold tracking-tight">
              <Counter to={s.value} suffix="+" />
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
