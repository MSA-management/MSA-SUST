import { createFileRoute } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Mail, ShieldCheck } from "lucide-react";
import { COMMITTEE, avatarFor } from "@/lib/msa-data";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/committee")({
  head: () => ({
    meta: [
      { title: "Executive Committee — Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Meet the General Secretary, Vice President, Publication Secretary, and executive members leading the association.",
      },
      { property: "og:title", content: "Executive Committee — Mymensingh Student Association" },
      { property: "og:description", content: "The current leadership team of the association." },
    ],
  }),
  component: Committee,
});

function Committee() {
  const leads = COMMITTEE.filter((c) => c.tier === "lead");
  const execs = COMMITTEE.filter((c) => c.tier === "exec");

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Executive Committee</h1>
        <p className="mt-2 text-sm text-muted-foreground">Term 2025 – 2027 leadership team.</p>
      </header>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {leads.map((c, i) => (
          <motion.article
            key={c.name}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, type: "spring", stiffness: 220, damping: 24 }}
            className="card-hover rounded-2xl border bg-card p-6 text-center"
          >
            <img
              src={avatarFor(c.name)}
              alt={c.name}
              loading="lazy"
              width={88}
              height={88}
              className="mx-auto size-22 rounded-full border bg-secondary"
            />
            <Badge className="mt-4 rounded-full">
              <ShieldCheck className="size-3" /> {c.post}
            </Badge>
            <h2 className="mt-3 text-lg font-bold">{c.name}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {c.department} · Batch {c.batch}
            </p>
            <p className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Mail className="size-3" /> {c.post.toLowerCase().replace(/\s+/g, "")}@msa.org.bd
            </p>
          </motion.article>
        ))}
      </div>

      <h2 className="mt-12 text-lg font-semibold">Executive Members</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {execs.map((c, i) => (
          <motion.article
            key={c.name}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.06, type: "spring", stiffness: 220, damping: 24 }}
            className="card-hover flex items-center gap-3 rounded-2xl border bg-card p-4"
          >
            <img
              src={avatarFor(c.name)}
              alt={c.name}
              loading="lazy"
              width={48}
              height={48}
              className="size-12 shrink-0 rounded-full border bg-secondary"
            />
            <div className="min-w-0">
              <p className="truncate font-semibold">{c.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {c.post} · Batch {c.batch}
              </p>
            </div>
          </motion.article>
        ))}
      </div>
    </div>
  );
}