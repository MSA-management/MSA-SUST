import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, Search, Trash2, UserCheck } from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { useLists } from "@/lib/auth";
import { useCommitteePosts, type CommitteeInput, type CommitteeMemberInput } from "@/lib/people";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Found = { id: number; fullName: string; username: string; session: string; departmentId: number; department: string; email: string; phone: string | null };

const blankMember = (): CommitteeMemberInput => ({
  userId: null, displayName: "", post: "", rank: 0, academicSession: null, departmentId: null, phone: null, email: null,
});
const NONE = "none";

/**
 * Committee form: session details and the member list. Each entry can be picked from existing
 * members (autofill: name, session, department, email) or typed by hand for people without an
 * account. Order on the page follows the list order.
 */
export function CommitteeForm({ initial, submitLabel, onSubmit }: {
  initial?: CommitteeInput; submitLabel: string; onSubmit: (input: CommitteeInput) => Promise<void>;
}) {
  const lists = useLists();
  const posts = useCommitteePosts();
  const year = new Date().getFullYear();
  const [name, setName] = useState(initial?.name ?? `${year}-${String(year + 1).slice(2)}`);
  const [startYear, setStartYear] = useState(String(initial?.startYear ?? year));
  const [endYear, setEndYear] = useState(String(initial?.endYear ?? year + 1));
  const [isCurrent, setIsCurrent] = useState(initial?.isCurrent ?? true);
  const [members, setMembers] = useState<CommitteeMemberInput[]>(initial?.members.length ? initial.members : [blankMember()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const update = (i: number, patch: Partial<CommitteeMemberInput>) => setMembers((ms) => ms.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const move = (i: number, by: number) => setMembers((ms) => {
    const next = [...ms]; const [m] = next.splice(i, 1); next.splice(i + by, 0, m!); return next;
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await onSubmit({
        name, startYear: Number(startYear), endYear: Number(endYear), isCurrent,
        members: members.map((m, i) => ({ ...m, rank: i + 1 })),
      });
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      toast.error(Object.keys(fields).length ? "Please fix the highlighted fields." : err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="space-y-4 rounded-3xl border bg-card p-6">
        <h2 className="font-bold">Session</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="c-name" label="Name" error={errors["name"]}>
            <Input id="c-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="2025-26" className="rounded-xl" />
          </Field>
          <Field id="c-start" label="Start year" error={errors["startYear"]}>
            <Input id="c-start" type="number" required value={startYear} onChange={(e) => setStartYear(e.target.value)} className="rounded-xl" />
          </Field>
          <Field id="c-end" label="End year" error={errors["endYear"]}>
            <Input id="c-end" type="number" required value={endYear} onChange={(e) => setEndYear(e.target.value)} className="rounded-xl" />
          </Field>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2">
          <span className="text-sm">Current committee<span className="block text-xs text-muted-foreground">On approval it replaces the current one and all members are notified.</span></span>
          <Switch checked={isCurrent} onCheckedChange={setIsCurrent} />
        </label>
      </section>

      <section className="space-y-4 rounded-3xl border bg-card p-6">
        <h2 className="font-bold">Members <span className="text-sm font-normal text-muted-foreground">(shown in this order)</span></h2>
        {(posts.data?.length ?? 0) === 0 && (
          <p className="text-sm text-muted-foreground">No committee posts yet: an admin adds them under Manage → Lists. You can still type a post.</p>
        )}
        {members.map((m, i) => (
          <div key={i} className="space-y-3 rounded-2xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">#{i + 1}{m.userId ? <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-primary"><UserCheck className="size-3" /> linked to a member</span> : null}</p>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Move down" disabled={i === members.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Remove" disabled={members.length === 1} onClick={() => setMembers((ms) => ms.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
              </div>
            </div>
            <MemberSearch onPick={(u) => update(i, { userId: u.id, displayName: u.fullName, academicSession: u.session, departmentId: u.departmentId, email: u.email, phone: u.phone })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id={`m-name-${i}`} label="Name" error={errors[`members.${i}.displayName`]}>
                <Input id={`m-name-${i}`} required value={m.displayName} onChange={(e) => update(i, { displayName: e.target.value, userId: null })} className="rounded-xl" />
              </Field>
              <Field id={`m-post-${i}`} label="Post" error={errors[`members.${i}.post`]}>
                {posts.data?.length ? (
                  <Select value={m.post} onValueChange={(v) => update(i, { post: v })}>
                    <SelectTrigger id={`m-post-${i}`} className="rounded-xl"><SelectValue placeholder="Choose post" /></SelectTrigger>
                    <SelectContent>
                      {[...posts.data.map((p) => p.name), ...(m.post && !posts.data.some((p) => p.name === m.post) ? [m.post] : [])].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input id={`m-post-${i}`} required value={m.post} onChange={(e) => update(i, { post: e.target.value })} className="rounded-xl" />
                )}
              </Field>
              <Field id={`m-sess-${i}`} label="Academic session">
                <Input id={`m-sess-${i}`} value={m.academicSession ?? ""} onChange={(e) => update(i, { academicSession: e.target.value })} placeholder="2019-20" className="rounded-xl" />
              </Field>
              <Field id={`m-dept-${i}`} label="Department">
                <Select value={m.departmentId ? String(m.departmentId) : NONE} onValueChange={(v) => update(i, { departmentId: v === NONE ? null : Number(v) })}>
                  <SelectTrigger id={`m-dept-${i}`} className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not set</SelectItem>
                    {lists.data?.departments.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field id={`m-phone-${i}`} label="Phone (members only)" error={errors[`members.${i}.phone`]}>
                <Input id={`m-phone-${i}`} inputMode="tel" value={m.phone ?? ""} onChange={(e) => update(i, { phone: e.target.value })} placeholder="01XXXXXXXXX" className="rounded-xl" />
              </Field>
              <Field id={`m-email-${i}`} label="Email (optional, members only)" error={errors[`members.${i}.email`]}>
                <Input id={`m-email-${i}`} type="email" value={m.email ?? ""} onChange={(e) => update(i, { email: e.target.value })} className="rounded-xl" />
              </Field>
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" className="min-h-11 rounded-xl" onClick={() => setMembers((ms) => [...ms, blankMember()])}>
          <Plus className="size-4" /> Add member
        </Button>
      </section>

      <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4 text-sm text-muted-foreground">
        An admin approves the committee (and any later edit) before it changes on the public page.
      </div>
      <Button type="submit" disabled={busy} className="min-h-11 w-full rounded-xl">
        {busy && <Loader2 className="size-4 animate-spin" />}{submitLabel}
      </Button>
    </form>
  );
}

/** Find a registered member by name and fill the entry from their account. */
function MemberSearch({ onPick }: { onPick: (u: Found) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      api<Found[]>(`/committee/member-search?q=${encodeURIComponent(q.trim())}`).then(setResults).catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a registered member to fill in (optional)" aria-label="Find member" className="min-h-11 rounded-xl pl-9" />
      {results.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border bg-popover shadow-lg">
          {results.map((u) => (
            <li key={u.id}>
              <button type="button" className="flex min-h-11 w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-accent"
                onClick={() => { onPick(u); setQ(""); setResults([]); }}>
                <span className="font-medium">{u.fullName}</span>
                <span className="text-xs text-muted-foreground">@{u.username} · {u.department} · {u.session}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string | undefined; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
