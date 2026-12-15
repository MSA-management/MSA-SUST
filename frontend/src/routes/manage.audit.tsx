import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { api } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { StaffPage } from "@/components/msa/staff-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/manage/audit")({
  head: () => ({ meta: [{ title: "Audit Log — Mymensingh Student Association" }] }),
  component: () => (
    <StaffPage title="Audit log" allow="staff" intro="Who did what and when. Read-only: entries can't be edited or deleted.">
      <AuditLog />
    </StaffPage>
  ),
});

type Row = {
  id: number; createdAt: string; action: string; targetType: string; targetId: number | null; summary: string;
  actor: { id: number; fullName: string; username: string };
};
const ALL = "all";

/** Plain-language names for the action codes the server records. */
const ACTION_LABEL: Record<string, string> = {
  "event.create": "Event created",
  "event.edit": "Event edited",
  "event.approve": "Event approved",
  "event.reject": "Event rejected",
  "event.cancel": "Event cancelled",
  "event.delete": "Event deleted",
  "payment.confirm": "Payment confirmed",
  "payment.reject": "Payment rejected",
  "budget.add": "Budget item added",
  "budget.remove": "Budget item removed",
  "budget.edit": "Budget item changed",
  "team.segment_add": "Event segment added",
  "team.segment_edit": "Event segment edited",
  "team.segment_remove": "Event segment removed",
  "team.volunteer": "Event team changed",
  "team.volunteer_remove": "Removed from event team",
  "team.convener_add": "Event convener added",
  "team.convener_remove": "Event convener removed",
  "event.registration_close": "Registration closed",
  "event.registration_open": "Registration opened again",
  "event.recap": "Event recap updated",
  "event.comment_delete": "Event comment deleted",
  "committee.create": "Committee submitted",
  "committee.edit": "Committee edited",
  "committee.approve": "Committee approved",
  "committee.reject": "Committee rejected",
  "post.create": "Post submitted",
  "post.auto_approve": "Post published by staff",
  "post.edit": "Post edited",
  "post.approve": "Post approved",
  "post.reject": "Post rejected",
  "post.remove": "Post removed",
  "post.delete": "Post deleted",
  "advisor.create": "Advisor added",
  "advisor.update": "Advisor edited",
  "advisor.delete": "Advisor removed",
  "list.create": "List item added",
  "list.update": "List item changed",
  "announcement.send": "Announcement sent",
  "user.staff_create": "Staff account created",
  "user.role_change": "Staff role changed",
  "user.suspend": "Account suspended",
  "user.restore": "Account restored",
  "user.delete": "Account deleted",
  "user.alumni_change": "Alumni tag changed",
  "user.password_reset": "Password reset on request",
  "user.password_reset_dismiss": "Password request dismissed",
};

/** Action groups of modules hidden in the UI (see lib/features.ts); their entries are not listed. */
const HIDDEN_GROUPS = [!FEATURES.posts && "post", !FEATURES.announcements && "announcement"].filter(Boolean) as string[];
const isHidden = (code: string) => HIDDEN_GROUPS.includes(code.split(".")[0]!);

/** "foo.bar_baz" → "Foo bar baz", for any code not in the table above. */
const actionLabel = (code: string) =>
  ACTION_LABEL[code] ?? code.replace(/[._]/g, " ").replace(/^./, (c) => c.toUpperCase());

function AuditLog() {
  const [action, setAction] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [actor, setActor] = useState("");
  const actions = useQuery({ queryKey: ["admin", "audit", "actions"], queryFn: () => api<string[]>("/admin/audit/actions") });
  const actionOptions = (actions.data ?? []).filter((a) => !isHidden(a)).sort((a, b) => actionLabel(a).localeCompare(actionLabel(b)));

  const params = new URLSearchParams();
  if (action !== ALL) params.set("action", action);
  if (HIDDEN_GROUPS.length) params.set("exclude", HIDDEN_GROUPS.join(","));
  if (from) params.set("from", new Date(`${from}T00:00:00`).toISOString());
  if (to) params.set("to", new Date(`${to}T23:59:59`).toISOString());
  const list = useInfiniteQuery({
    queryKey: ["admin", "audit", params.toString()],
    queryFn: ({ pageParam }) => api<{ items: Row[]; nextBefore: number | null }>(`/admin/audit?${params}${pageParam ? `&before=${pageParam}` : ""}`),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
  });
  const needle = actor.trim().toLowerCase();
  const rows = (list.data?.pages.flatMap((p) => p.items) ?? []).filter(
    (r) => !needle || r.actor.fullName.toLowerCase().includes(needle) || r.actor.username.toLowerCase().includes(needle),
  );

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label>Action</Label>
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger className="min-h-11 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All actions</SelectItem>
              {actionOptions.map((a) => <SelectItem key={a} value={a}>{actionLabel(a)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="au-by">User</Label><Input id="au-by" value={actor} onChange={(e) => setActor(e.target.value)} placeholder="Name or username" className="min-h-11 rounded-xl" /></div>
        <div className="space-y-1.5"><Label htmlFor="au-from">From</Label><Input id="au-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-11 rounded-xl" /></div>
        <div className="space-y-1.5"><Label htmlFor="au-to">To</Label><Input id="au-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-11 rounded-xl" /></div>
      </div>

      {list.isPending ? <div className="mt-6 h-40 animate-pulse rounded-2xl border bg-card" /> : rows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">No entries match.</p>
      ) : (
        <ul className="mt-6 divide-y rounded-lg border bg-card">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm">{r.summary}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {format(new Date(r.createdAt), "d MMM yyyy, h:mm a")} · {r.actor.fullName} (@{r.actor.username})
                </p>
              </div>
              <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">{actionLabel(r.action)}</span>
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <Button variant="outline" className="mt-4 min-h-11 w-full rounded-xl" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>Load older</Button>
      )}
    </>
  );
}
