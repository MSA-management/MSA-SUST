import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, GraduationCap, Search } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth, type Role } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { TagBadge } from "@/components/msa/tag-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type UserKind = "members" | "staff";
export const userKeys = { all: ["admin", "users"] as const };

type Status = "active" | "suspended" | "deleted";
type Row = {
  id: number; username: string; fullName: string; email: string; role: Role; status: Status;
  session: string | null; department: string | null; departmentId: number | null; isGraduated: boolean;
  advisorId: number | null; advisorPost: string | null; mustChangePassword: boolean;
};
type Confirm = { title: string; text: string; run: () => Promise<unknown> };

const ALL = "all";

/**
 * Searchable list of member accounts or staff accounts with the actions allowed on each.
 * Moderators only look accounts up. Admins: suspend/delete/restore and the Advisor tag for
 * members; switch moderator/admin and suspend/delete/restore for staff. The Alumni tag is the
 * member's own choice. Passwords are reset only from a request (Password requests page).
 */
export function UserList({ kind }: { kind: UserKind }) {
  const { user: me, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [advisorFor, setAdvisorFor] = useState<Row | null>(null);

  useEffect(() => { const t = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [typed]);
  const params = new URLSearchParams({ page: String(page), kind });
  if (search) params.set("search", search);
  if (status !== ALL) params.set("status", status);
  const list = useQuery({
    queryKey: [...userKeys.all, params.toString()],
    queryFn: () => api<{ items: Row[]; total: number; pageSize: number }>(`/admin/users?${params}`),
    placeholderData: keepPreviousData,
  });
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: userKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["admin", "advisors"] }),
      queryClient.invalidateQueries({ queryKey: ["directory"] }),
    ]);

  const act = async (run: () => Promise<unknown>, done: string) => {
    try { await run(); toast.success(done); await refresh(); }
    catch (err) { toast.error(err instanceof ApiError ? err.message : "Could not save"); }
  };

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Name, username or email" aria-label="Search users" className="min-h-11 rounded-xl pl-9" />
        </div>
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
          <SelectTrigger aria-label="Status" className="min-h-11 w-40 rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="deleted">Deleted</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {list.isPending ? <div className="mt-6 h-40 animate-pulse rounded-2xl border bg-card" /> : !list.data?.items.length ? (
        <p className="mt-6 rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">No users found.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {list.data.items.map((u) => {
            const self = u.id === me?.id;
            return (
              <li key={u.id} className="rounded-2xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {u.status === "active" && kind === "members" ? <Link to="/directory/$username" params={{ username: u.username }} className="hover:underline">{u.fullName}</Link> : u.fullName}
                      {self && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">@{u.username} · {u.email}</p>
                    {kind === "members" && (
                      <>
                        <p className="truncate text-xs text-muted-foreground">{u.department ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">Session {u.session ?? "—"}</p>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary" className="rounded-full capitalize">{u.role}</Badge>
                    {u.status !== "active" && <Badge variant="destructive" className="rounded-full capitalize">{u.status}</Badge>}
                    {kind === "members" && u.advisorId !== null && <TagBadge>Advisor · {u.advisorPost}</TagBadge>}
                    {kind === "members" && u.isGraduated && <TagBadge>Alumni</TagBadge>}
                    {u.mustChangePassword && <Badge variant="outline" className="rounded-full">Temporary password</Badge>}
                  </div>
                </div>
                {!self && isAdmin && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                        {kind === "staff" && (
                          <Select value={u.role} onValueChange={(role) => setConfirm({
                            title: `Make @${u.username} ${role}?`,
                            text: `They get ${role} permissions at once.`,
                            run: () => act(() => api(`/admin/users/${u.id}/role`, "PATCH", { role }), "Role changed"),
                          })}>
                            <SelectTrigger aria-label="Role" className="min-h-11 w-36 rounded-xl"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="moderator">Moderator</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                        {u.status === "active" ? (
                          <>
                            <Button variant="outline" className="min-h-11 rounded-xl" onClick={() => setConfirm({
                              title: `Suspend @${u.username}?`, text: "They are signed out and can't sign in until restored.",
                              run: () => act(() => api(`/admin/users/${u.id}/status`, "PATCH", { status: "suspended" }), "Suspended"),
                            })}>Suspend</Button>
                            <Button variant="outline" className="min-h-11 rounded-xl text-destructive" onClick={() => setConfirm({
                              title: `Delete @${u.username}?`, text: "Soft delete: they leave the directory and can't sign in. Their records stay and you can restore them later.",
                              run: () => act(() => api(`/admin/users/${u.id}/status`, "PATCH", { status: "deleted" }), "Deleted"),
                            })}>Delete</Button>
                          </>
                        ) : (
                          <Button variant="outline" className="min-h-11 rounded-xl" onClick={() => act(() => api(`/admin/users/${u.id}/status`, "PATCH", { status: "active" }), "Restored")}>Restore</Button>
                        )}
                        {kind === "members" && u.status === "active" && (u.advisorId === null ? (
                          <Button variant="ghost" className="min-h-11 rounded-xl" onClick={() => setAdvisorFor(u)}>
                            <GraduationCap className="size-4" /> Tag as advisor
                          </Button>
                        ) : (
                          <Button variant="ghost" className="min-h-11 rounded-xl" onClick={() => setConfirm({
                            title: `Remove the Advisor tag from @${u.username}?`,
                            text: "They stay a member; only the Advisor tag and post are removed.",
                            run: () => act(() => api(`/admin/advisors/${u.advisorId}`, "DELETE"), "Advisor tag removed"),
                          })}>Remove Advisor tag</Button>
                        ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pages">
          <Button variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></Button>
          <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
          <Button variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></Button>
        </nav>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction className="min-h-11 rounded-xl" onClick={() => {
              const c = confirm;
              setConfirm(null);
              c?.run().catch((err) => toast.error(err instanceof ApiError ? err.message : "Could not save"));
            }}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {advisorFor && (
        <AdvisorDialog
          member={advisorFor}
          onClose={() => setAdvisorFor(null)}
          onSave={(post) =>
            act(
              () => api("/admin/advisors", "POST", { name: advisorFor.fullName, post, departmentId: advisorFor.departmentId, userId: advisorFor.id }),
              "Tagged as advisor",
            )
          }
        />
      )}
    </>
  );
}

/** Ask for the teacher's post (Lecturer, Professor...) before giving the Advisor tag. */
function AdvisorDialog({ member, onClose, onSave }: { member: Row; onClose: () => void; onSave: (post: string) => Promise<void> }) {
  const [post, setPost] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            await onSave(post.trim());
            setBusy(false);
            onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>Tag {member.fullName} as advisor</DialogTitle>
            <DialogDescription>
              They appear in the Advisors section of the directory with this post, instead of the member list.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="adv-post">Post</Label>
            <Input id="adv-post" required minLength={2} maxLength={80} value={post} onChange={(e) => setPost(e.target.value)} placeholder="Lecturer, Assistant Professor, Professor..." className="h-11" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11 rounded-md" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy || post.trim().length < 2} className="h-11 rounded-md">Tag as advisor</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
