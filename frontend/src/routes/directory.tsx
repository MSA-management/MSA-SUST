import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion, AnimatePresence } from "motion/react";
import { Search, MapPin, Mail, SearchX } from "lucide-react";
import {
  MEMBERS,
  DEPARTMENTS,
  BATCHES,
  HOMETOWNS,
  SYLHET_LOCATIONS,
  avatarFor,
  type Member,
} from "@/lib/msa-data";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/directory")({
  head: () => ({
    meta: [
      { title: "Member Directory — Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Search students, alumni, and teachers by department, batch, hometown, and Sylhet location.",
      },
      { property: "og:title", content: "Member Directory — Mymensingh Student Association" },
      {
        property: "og:description",
        content: "Find members by department, batch, hometown, and Sylhet location.",
      },
    ],
  }),
  component: Directory,
});

const ALL = "all";

function FilterSelect({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: string[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="rounded-xl">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{placeholder}: All</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Directory() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState(ALL);
  const [dept, setDept] = useState(ALL);
  const [batch, setBatch] = useState(ALL);
  const [hometown, setHometown] = useState(ALL);
  const [sylhet, setSylhet] = useState(ALL);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState<Member | null>(null);

  useEffect(() => {
    setLoading(true);
    const id = setTimeout(() => setLoading(false), 420);
    return () => clearTimeout(id);
  }, [query, type, dept, batch, hometown, sylhet]);

  const results = useMemo(
    () =>
      MEMBERS.filter((m) => {
        const q = query.trim().toLowerCase();
        return (
          (!q ||
            m.name.toLowerCase().includes(q) ||
            m.regNo.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q)) &&
          (type === ALL || m.type === type) &&
          (dept === ALL || m.department === dept) &&
          (batch === ALL || m.batch === batch) &&
          (hometown === ALL || m.hometown === hometown) &&
          (sylhet === ALL || m.sylhetLocation === sylhet)
        );
      }),
    [query, type, dept, batch, hometown, sylhet],
  );

  const reset = () => {
    setQuery("");
    setType(ALL);
    setDept(ALL);
    setBatch(ALL);
    setHometown(ALL);
    setSylhet(ALL);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Member Directory</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {MEMBERS.length} registered members across students, alumni, and teachers.
        </p>
      </header>

      <div className="glass mt-6 rounded-2xl p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, registration no, or email"
            className="rounded-xl pl-9"
          />
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <FilterSelect
            value={type}
            onChange={setType}
            placeholder="Type"
            options={["Student", "Alumni", "Teacher"]}
          />
          <FilterSelect
            value={dept}
            onChange={setDept}
            placeholder="Department"
            options={DEPARTMENTS}
          />
          <FilterSelect value={batch} onChange={setBatch} placeholder="Batch" options={BATCHES} />
          <FilterSelect
            value={hometown}
            onChange={setHometown}
            placeholder="Hometown"
            options={HOMETOWNS}
          />
          <FilterSelect
            value={sylhet}
            onChange={setSylhet}
            placeholder="Sylhet Area"
            options={SYLHET_LOCATIONS}
          />
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="size-14 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <Skeleton className="mt-4 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-4/5" />
              <Skeleton className="mt-4 h-9 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mt-10 rounded-2xl border border-dashed p-14 text-center"
        >
          <SearchX className="mx-auto size-8 text-muted-foreground" />
          <h2 className="mt-4 text-lg font-semibold">No members found</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Try widening your filters or clearing the search.
          </p>
          <Button onClick={reset} variant="outline" className="mt-5 rounded-xl">
            Reset filters
          </Button>
        </motion.div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {results.map((m, i) => (
              <motion.article
                key={m.id}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ delay: Math.min(i * 0.03, 0.3), type: "spring", stiffness: 240, damping: 24 }}
                className="card-hover flex flex-col rounded-2xl border bg-card p-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={avatarFor(m.name)}
                    alt={m.name}
                    loading="lazy"
                    width={56}
                    height={56}
                    className="size-14 shrink-0 rounded-full border bg-secondary"
                  />
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold">{m.name}</h2>
                    <Badge
                      variant={m.type === "Teacher" ? "default" : "secondary"}
                      className="mt-1 rounded-full text-[11px]"
                    >
                      {m.type}
                    </Badge>
                  </div>
                </div>
                <dl className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                  <div className="flex justify-between gap-3">
                    <dt>Reg. No</dt>
                    <dd className="truncate font-medium text-foreground">{m.regNo}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Department</dt>
                    <dd className="truncate text-right font-medium text-foreground">
                      {m.department}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Batch</dt>
                    <dd className="font-medium text-foreground">{m.batch}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Hometown</dt>
                    <dd className="font-medium text-foreground">{m.hometown}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5">
                    <MapPin className="size-3" /> {m.sylhetLocation}
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-1 truncate">
                    <Mail className="size-3 shrink-0" /> {m.email}
                  </span>
                </div>
                <Button
                  variant="secondary"
                  className="mt-4 w-full rounded-xl"
                  onClick={() => setActive(m)}
                >
                  View Profile
                </Button>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      )}

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="rounded-2xl backdrop-blur-xl">
          {active && (
            <>
              <DialogHeader>
                <DialogTitle>{active.name}</DialogTitle>
                <DialogDescription>
                  {active.type} · {active.department} · Batch {active.batch}
                </DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-4">
                <img
                  src={avatarFor(active.name)}
                  alt={active.name}
                  loading="lazy"
                  width={72}
                  height={72}
                  className="size-18 rounded-full border bg-secondary"
                />
                <div className="min-w-0 text-sm">
                  <p className="truncate">{active.email}</p>
                  <p className="text-muted-foreground">{active.regNo}</p>
                  {active.workplace && (
                    <p className="text-muted-foreground">{active.workplace}</p>
                  )}
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{active.bio}</p>
              <div className="flex flex-wrap gap-2">
                {active.skills.map((s) => (
                  <Badge key={s} variant="outline" className="rounded-full">
                    {s}
                  </Badge>
                ))}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}