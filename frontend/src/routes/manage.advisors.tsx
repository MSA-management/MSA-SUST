import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Search, Trash2, UserCheck } from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { useLists } from "@/lib/auth";
import { StaffPage } from "@/components/msa/staff-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/manage/advisors")({
  head: () => ({ meta: [{ title: "Advisors — Mymensingh Student Association" }] }),
  component: () => (
    <StaffPage title="Advisors" allow="admin" intro="Teachers shown with the Advisor tag. Link one to a member account, or add a teacher who has no login.">
      <Advisors />
    </StaffPage>
  ),
});

type Advisor = { id: number; name: string; post: string; departmentId: number | null; department: string | null; userId: number | null; username: string | null; photoUrl: string | null; email: string | null; phone: string | null };
type Draft = { id: number | null; name: string; post: string; departmentId: number | null; userId: number | null; username: string | null; photoUrl: string | null; email: string; phone: string };
type Found = { id: number; fullName: string; username: string; departmentId: number; department: string };
const NONE = "none";
const empty: Draft = { id: null, name: "", post: "", departmentId: null, userId: null, username: null, photoUrl: null, email: "", phone: "" };

function Advisors() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ["admin", "advisors"], queryFn: () => api<Advisor[]>("/admin/advisors") });
  const [draft, setDraft] = useState<Draft | null>(null);
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin", "advisors"] }),
    queryClient.invalidateQueries({ queryKey: ["directory"] }),
  ]);

  const remove = async (a: Advisor) => {
    if (!window.confirm(`Remove ${a.name} as advisor?`)) return;
    try { await api(`/admin/advisors/${a.id}`, "DELETE"); toast.success("Removed"); await refresh(); }
    catch (err) { toast.error(err instanceof ApiError ? err.message : "Could not remove"); }
  };

  return (
    <>
      <Button className="min-h-11 rounded-xl" onClick={() => setDraft(empty)}><Plus className="size-4" /> Add advisor</Button>
      {list.isPending ? <div className="mt-6 h-24 animate-pulse rounded-2xl border bg-card" /> : !list.data?.length ? (
        <p className="mt-6 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">No advisors yet.</p>
      ) : (
        <ul className="mt-6 divide-y rounded-2xl border bg-card">
          {list.data.map((a) => (
            <li key={a.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{a.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {a.post}{a.department ? ` · ${a.department}` : ""}{a.username ? ` · linked to @${a.username}` : " · no account"}
                </p>
                {(a.phone || a.email) && (
                  <p className="truncate text-xs text-muted-foreground">{[a.phone, a.email].filter(Boolean).join(" · ")}</p>
                )}
              </div>
              <Button variant="ghost" size="icon" className="size-11 rounded-xl" aria-label={`Edit ${a.name}`}
                onClick={() => setDraft({ id: a.id, name: a.name, post: a.post, departmentId: a.departmentId, userId: a.userId, username: a.username, photoUrl: a.photoUrl, email: a.email ?? "", phone: a.phone ?? "" })}><Pencil className="size-4" /></Button>
              <Button variant="ghost" size="icon" className="size-11 rounded-xl text-destructive" aria-label={`Remove ${a.name}`} onClick={() => remove(a)}><Trash2 className="size-4" /></Button>
            </li>
          ))}
        </ul>
      )}
      {draft && <AdvisorDialog draft={draft} onClose={() => setDraft(null)} onSaved={refresh} />}
    </>
  );
}

function AdvisorDialog({ draft: initial, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const lists = useLists();
  const [d, setD] = useState(initial);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(() => api<Found[]>(`/committee/member-search?q=${encodeURIComponent(q.trim())}`).then(setFound).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [q]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { name: d.name, post: d.post, departmentId: d.departmentId, userId: d.userId, photoUrl: d.photoUrl, email: d.email.trim(), phone: d.phone };
    try {
      if (d.id) await api(`/admin/advisors/${d.id}`, "PATCH", body);
      else await api("/admin/advisors", "POST", body);
      toast.success("Saved");
      await onSaved();
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{d.id ? "Edit advisor" : "Add advisor"}</DialogTitle>
            <DialogDescription>An advisor linked to a member shows as Advisor on their card. Search only finds members (the search box is optional).</DialogDescription>
          </DialogHeader>
          {d.userId ? (
            <p className="flex items-center gap-2 rounded-xl border bg-primary/5 p-3 text-sm">
              <UserCheck className="size-4 text-primary" /> Linked to @{d.username}
              <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => setD({ ...d, userId: null, username: null })}>Unlink</Button>
            </p>
          ) : (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Link to a member (optional)" aria-label="Find member" className="min-h-11 rounded-xl pl-9" />
              {found.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border bg-popover shadow-lg">
                  {found.map((u) => (
                    <li key={u.id}>
                      <button type="button" className="flex min-h-11 w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-accent"
                        onClick={() => { setD({ ...d, userId: u.id, username: u.username, name: u.fullName, departmentId: u.departmentId }); setQ(""); setFound([]); }}>
                        <span className="font-medium">{u.fullName}</span>
                        <span className="text-xs text-muted-foreground">@{u.username} · {u.department}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="a-name">Name</Label>
            <Input id="a-name" required minLength={2} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} className="rounded-xl" />
            {errors["name"] && <p className="text-xs text-destructive">{errors["name"]}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-post">Post</Label>
            <Input id="a-post" required minLength={2} value={d.post} onChange={(e) => setD({ ...d, post: e.target.value })} placeholder="Lecturer, Professor, ..." className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-dept">Department</Label>
            <Select value={d.departmentId ? String(d.departmentId) : NONE} onValueChange={(v) => setD({ ...d, departmentId: v === NONE ? null : Number(v) })}>
              <SelectTrigger id="a-dept" className="rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Not set</SelectItem>
                {lists.data?.departments.map((dep) => <SelectItem key={dep.id} value={String(dep.id)}>{dep.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="a-phone">Phone (optional)</Label>
              <Input id="a-phone" type="tel" inputMode="tel" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} placeholder="01XXXXXXXXX or +1 417 555 0142" className="rounded-xl" />
              {errors["phone"] && <p className="text-xs text-destructive">{errors["phone"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="a-email">Email (optional)</Label>
              <Input id="a-email" type="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} className="rounded-xl" />
              {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Phone and email are shown on the advisor's card to signed-in members only.</p>
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="min-h-11 rounded-xl">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
