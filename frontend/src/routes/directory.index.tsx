import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, GraduationCap, Search, SearchX } from "lucide-react";
import { useLists } from "@/lib/auth";
import { avatarFor } from "@/lib/msa-data";
import {
  TAG_LABEL,
  useAdvisors,
  useDirectory,
  useDirectorySessions,
  type Advisor,
  type DirectoryCard,
  type DirectoryFilters,
} from "@/lib/people";
import { TagBadge } from "@/components/msa/tag-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/directory/")({
  head: () => ({
    meta: [
      { title: "Member Directory — Mymensingh Student Association" },
      { name: "description", content: "Find members by name, job, university, country, department, session and upazila." },
    ],
  }),
  component: Directory,
});

const ALL = "all";
const EMPTY: DirectoryFilters = { search: "", place: "", session: "", departmentId: "", upazilaId: "", page: 1 };

function Directory() {
  const lists = useLists();
  const sessions = useDirectorySessions();
  const [filters, setFilters] = useState(EMPTY);
  const [typed, setTyped] = useState("");
  const [typedPlace, setTypedPlace] = useState("");

  // Search after typing stops; any filter change goes back to page 1.
  useEffect(() => {
    const t = setTimeout(
      () =>
        setFilters((f) =>
          f.search === typed.trim() && f.place === typedPlace.trim()
            ? f
            : { ...f, search: typed.trim(), place: typedPlace.trim(), page: 1 },
        ),
      300,
    );
    return () => clearTimeout(t);
  }, [typed, typedPlace]);
  const setFilter = (key: "session" | "departmentId" | "upazilaId", value: string) =>
    setFilters((f) => ({ ...f, [key]: value === ALL ? "" : value, page: 1 }));

  const directory = useDirectory(filters);
  const advisors = useAdvisors(filters.search);
  const pages = directory.data ? Math.max(1, Math.ceil(directory.data.total / directory.data.pageSize)) : 1;
  // Advisors follow only the name/profession search; the other filters are about members.
  const memberOnlyFilter = filters.place || filters.session || filters.departmentId || filters.upazilaId;
  const filtered = filters.search || memberOnlyFilter;
  const advisorMatches = !memberOnlyFilter && filters.page === 1 ? (advisors.data ?? []) : [];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header>
        <h1 className="text-2xl font-semibold sm:text-3xl">Member Directory</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Students, alumni and advisors of the association. Members choose what their profile shows.
        </p>
      </header>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Name, profession or job (e.g. engineer, professor)"
            aria-label="Search by name, profession or job"
            className="min-h-11 rounded-xl pl-9"
          />
        </div>
        <div className="relative">
          <GraduationCap className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={typedPlace}
            onChange={(e) => setTypedPlace(e.target.value)}
            placeholder="University or country, e.g. SUST, USA, Germany"
            aria-label="Search by university or country"
            className="min-h-11 rounded-xl pl-9"
          />
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <FilterSelect label="Session" value={filters.session} onChange={(v) => setFilter("session", v)}
          options={(sessions.data ?? []).map((s) => ({ value: s, label: s }))} />
        <FilterSelect label="Department" value={filters.departmentId} onChange={(v) => setFilter("departmentId", v)}
          options={(lists.data?.departments ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
        <FilterSelect label="Upazila" value={filters.upazilaId} onChange={(v) => setFilter("upazilaId", v)}
          options={(lists.data?.upazilas ?? []).map((u) => ({ value: String(u.id), label: u.name }))} />
      </div>

      {advisorMatches.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Advisors</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {advisorMatches.map((a) => (
              <AdvisorCard key={a.id} advisor={a} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        {directory.data && (
          <p className="text-sm text-muted-foreground">
            {directory.data.total} {directory.data.total === 1 ? "member" : "members"}
          </p>
        )}
        {directory.isPending ? (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl border bg-card" />
            ))}
          </div>
        ) : directory.isError ? (
          <Empty>The directory couldn't be loaded. Please refresh the page.</Empty>
        ) : directory.data.items.length === 0 ? (
          advisorMatches.length > 0 ? (
            // Advisors matched above: a short line, not a full-page empty state.
            <p className="mt-1 text-sm text-muted-foreground">No other members match.</p>
          ) : (
            <Empty>
              <SearchX className="mx-auto mb-2 size-6" />
              {filtered ? "Nobody matches these filters." : "No members yet."}
            </Empty>
          )
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {directory.data.items.map((m, i) => (
              <MemberCard key={m.username} member={m} index={i} />
            ))}
          </div>
        )}

        {pages > 1 && (
          <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pages">
            <Button variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Previous page"
              disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-sm text-muted-foreground">Page {filters.page} of {pages}</span>
            <Button variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Next page"
              disabled={filters.page >= pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>
              <ChevronRight className="size-4" />
            </Button>
          </nav>
        )}
      </section>
    </div>
  );
}

/** Same-size cards: photo, name, session, department, tag (plan.md, Module 4). */
function MemberCard({ member: m, index }: { member: DirectoryCard; index: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 10) * 0.03, type: "spring", stiffness: 260, damping: 24 }}>
      <Link to="/directory/$username" params={{ username: m.username }}
        className="card-hover flex h-full flex-col items-center rounded-2xl border bg-card p-4 text-center">
        <img src={m.photoUrl ?? avatarFor(m.fullName)} alt="" loading="lazy"
          className="size-16 rounded-full border bg-secondary object-cover" />
        <div className="mt-3 h-5">
          {m.tag && <TagBadge>{TAG_LABEL[m.tag]}</TagBadge>}
        </div>
        <p className="mt-2 line-clamp-2 font-semibold leading-snug">{m.fullName}</p>
        {m.profession && <p className="mt-0.5 line-clamp-1 text-xs font-medium text-brand-blue">{m.profession}</p>}
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.department}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Session {m.session}</p>
      </Link>
    </motion.div>
  );
}

/** An advisor: links to the profile when the teacher has a listed member account. */
function AdvisorCard({ advisor: a }: { advisor: Advisor }) {
  const body = (
    <>
      <img src={a.photoUrl ?? avatarFor(a.name)} alt="" className="size-16 rounded-full border bg-secondary object-cover" />
      <TagBadge className="mt-3">Advisor</TagBadge>
      <p className="mt-2 line-clamp-2 font-semibold leading-snug">{a.name}</p>
      <p className="mt-1 line-clamp-4 text-xs text-muted-foreground">
        {a.post}{a.department ? ` · ${a.department}` : ""}
      </p>
      {(a.phone || a.email) && (
        <div className="mt-2 w-full space-y-0.5 border-t pt-2 text-xs">
          {a.phone && <p className="truncate">{a.phone}</p>}
          {a.email && <p className="truncate text-muted-foreground">{a.email}</p>}
        </div>
      )}
    </>
  );
  const box = "flex h-full flex-col items-center rounded-2xl border bg-card p-4 text-center";
  return a.username ? (
    <Link to="/directory/$username" params={{ username: a.username }} className={`card-hover ${box}`}>{body}</Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

function FilterSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[];
}) {
  return (
    <Select value={value || ALL} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="min-h-11 rounded-xl">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All {label.toLowerCase()}s</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="mt-3 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">{children}</div>;
}
