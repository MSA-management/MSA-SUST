import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Pencil, Plus, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { StaffPage } from "@/components/msa/staff-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/manage/lists")({
  head: () => ({ meta: [{ title: "Lists — Mymensingh Student Association" }] }),
  component: () => (
    <StaffPage title="Lists" allow="admin" intro="The dropdowns members and moderators pick from. Switch an entry off instead of deleting it, so old records keep their names.">
      <Tabs defaultValue="departments">
        <TabsList className="rounded-xl">
          <TabsTrigger value="departments" className="rounded-lg">Departments</TabsTrigger>
          <TabsTrigger value="upazilas" className="rounded-lg">Upazilas</TabsTrigger>
          <TabsTrigger value="committee-posts" className="rounded-lg">Committee posts</TabsTrigger>
        </TabsList>
        <TabsContent value="departments" className="mt-6"><ListEditor kind="departments" /></TabsContent>
        <TabsContent value="upazilas" className="mt-6"><ListEditor kind="upazilas" /></TabsContent>
        <TabsContent value="committee-posts" className="mt-6"><ListEditor kind="committee-posts" /></TabsContent>
      </Tabs>
    </StaffPage>
  ),
});

type Kind = "departments" | "upazilas" | "committee-posts";
type Entry = { id: number; name: string; active: boolean; rank?: number };

function ListEditor({ kind }: { kind: Kind }) {
  const queryClient = useQueryClient();
  const hasRank = kind === "committee-posts";
  const list = useQuery({ queryKey: ["admin", "lists", kind], queryFn: () => api<Entry[]>(`/admin/lists/${kind}`) });
  const [name, setName] = useState("");
  const [rank, setRank] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin", "lists", kind] }),
    queryClient.invalidateQueries({ queryKey: ["lists"] }),
    queryClient.invalidateQueries({ queryKey: ["committee", "posts"] }),
  ]);
  const save = async (run: () => Promise<unknown>, done: string) => {
    try { await run(); toast.success(done); await refresh(); return true; }
    catch (err) { toast.error(err instanceof ApiError ? err.message : "Could not save"); return false; }
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const body = hasRank ? { name, rank: Number(rank) || 0 } : { name };
    if (await save(() => api(`/admin/lists/${kind}`, "POST", body), "Added")) { setName(""); setRank(""); }
  };

  const rows = [...(list.data ?? [])].sort((a, b) => (hasRank ? (a.rank ?? 0) - (b.rank ?? 0) : 0) || a.name.localeCompare(b.name));

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <Input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder={hasRank ? "e.g. President" : "Name"} aria-label="New entry" className="min-h-11 min-w-0 flex-1 rounded-xl" />
        {hasRank && <Input type="number" min={0} value={rank} onChange={(e) => setRank(e.target.value)} placeholder="Order" aria-label="Display order" className="min-h-11 w-24 rounded-xl" />}
        <Button type="submit" className="min-h-11 rounded-xl"><Plus className="size-4" /> Add</Button>
      </form>
      {hasRank && <p className="text-xs text-muted-foreground">Order decides how posts are suggested in the committee form (1 = first).</p>}
      {list.isPending ? <div className="h-24 animate-pulse rounded-2xl border bg-card" /> : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">No entries yet.</p>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {rows.map((r) => (
            <li key={r.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              {editing?.id === r.id ? (
                <form className="flex flex-1 gap-2" onSubmit={async (e) => {
                  e.preventDefault();
                  if (await save(() => api(`/admin/lists/${kind}/${r.id}`, "PATCH", { name: editing.name }), "Renamed")) setEditing(null);
                }}>
                  <Input autoFocus required value={editing.name} onChange={(e) => setEditing({ id: r.id, name: e.target.value })} className="min-h-11 rounded-xl" aria-label="Name" />
                  <Button type="submit" size="icon" className="size-11 rounded-xl" aria-label="Save"><Check className="size-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="size-11 rounded-xl" aria-label="Cancel" onClick={() => setEditing(null)}><X className="size-4" /></Button>
                </form>
              ) : (
                <>
                  <span className={`min-w-0 flex-1 truncate ${r.active ? "" : "text-muted-foreground line-through"}`}>
                    {hasRank && <span className="mr-2 text-xs text-muted-foreground">#{r.rank}</span>}{r.name}
                  </span>
                  <Button variant="ghost" size="icon" className="size-11 rounded-xl" aria-label={`Rename ${r.name}`} onClick={() => setEditing({ id: r.id, name: r.name })}><Pencil className="size-4" /></Button>
                  <Switch checked={r.active} aria-label={r.active ? `Switch off ${r.name}` : `Switch on ${r.name}`}
                    onCheckedChange={(active) => save(() => api(`/admin/lists/${kind}/${r.id}`, "PATCH", { active }), active ? "Switched on" : "Switched off")} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
