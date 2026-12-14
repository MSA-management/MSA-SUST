// app/page.jsx
import Image from "next/image";
import Link from "next/link";
import { Users, GraduationCap, BookOpen, HeartHandshake, Handshake, CalendarDays } from "lucide-react";

const stats = [
  { label: "Alumni", value: "250+", icon: GraduationCap },
  { label: "Teachers", value: "50+", icon: BookOpen },
  { label: "Students", value: "1000+", icon: Users },
];

const offerings = [
  {
    icon: Handshake,
    title: "Networking",
    description:
      "Connect with fellow students and alumni from Mymensingh across universities and industries.",
  },
  {
    icon: HeartHandshake,
    title: "Mentorship",
    description:
      "Get guidance from seniors and professionals who've walked the same path before you.",
  },
  {
    icon: CalendarDays,
    title: "Events & Reunions",
    description:
      "Join reunions, workshops, and gatherings that keep the community connected year-round.",
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
        <div className="flex flex-col items-start gap-5">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            Mymensingh Student Association
          </h1>
          <p className="max-w-md text-base text-neutral-600 dark:text-neutral-300">
            A community connecting students and alumni from Mymensingh across
            institutions, built on mentorship, shared roots, and support that
            lasts beyond graduation.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/member"
              className="rounded-md border border-neutral-300 px-6 py-2.5 text-sm font-medium text-neutral-700 transition-all hover:-translate-y-0.5 hover:border-brand-blue hover:text-brand-blue hover:shadow-sm dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-brand-blue dark:hover:text-brand-blue"
            >
              Explore Directory
            </Link>
            <Link
              href="/signup"
              className="rounded-md bg-brand-blue px-6 py-2.5 text-sm font-medium text-white transition-all hover:-translate-y-0.5 hover:opacity-90 hover:shadow-md"
            >
              Join Association
            </Link>
          </div>
        </div>

        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg">
          <Image
            src="/assets/hero.jpg"
            alt="Members of the Mymensingh Student Association gathered together"
            fill
            priority
            className="object-cover"
          />
        </div>
      </section>

      {/* About / summary */}
      <section className="border-t border-neutral-200 dark:border-neutral-800">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="mb-6 text-center text-2xl font-semibold">Who we are</h2>
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-6 dark:border-neutral-800 dark:bg-neutral-900 sm:p-8">
            <p className="text-center text-base leading-relaxed text-neutral-600 dark:text-neutral-300">
              The Mymensingh Student Association is a non-profit community
              bringing together students and alumni who trace their roots to
              Mymensingh. We help members stay connected, support each other
              academically and professionally, and give back to our home
              district through mentorship, scholarships, and shared
              opportunity.
            </p>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-t border-neutral-200 dark:border-neutral-800">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {stats.map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="flex flex-col items-center gap-2 rounded-lg border border-neutral-200 py-8 text-center dark:border-neutral-800"
              >
                <Icon className="text-brand-blue" size={22} />
                <p className="text-3xl font-semibold">{value}</p>
                <p className="text-sm text-neutral-500 dark:text-neutral-400">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What we offer */}
      <section className="border-t border-neutral-200 dark:border-neutral-800">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <h2 className="mb-10 text-center text-2xl font-semibold">What we do</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {offerings.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="group rounded-lg border border-neutral-200 p-6 transition-all hover:-translate-y-1 hover:border-brand-blue hover:shadow-md dark:border-neutral-800 dark:hover:border-brand-blue"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-blue/10 text-brand-blue transition-colors group-hover:bg-brand-blue group-hover:text-white">
                  <Icon size={18} />
                </div>
                <h3 className="mt-4 text-sm font-medium">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}