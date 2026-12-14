import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { StaffPage } from "@/components/msa/staff-page";
import { UserList, userKeys } from "@/components/msa/user-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/manage/staff")({
  head: () => ({ meta: [{ title: "Staff accounts — Mymensingh Student Association" }] }),
  component: () => (
    <StaffPage
      title="Staff accounts"
      allow="admin"
      intro="Moderators and admins. They only run the dashboard: they are not members, have no profile and don't appear in the directory."
    >
      <CreateStaff />
      <h2 className="mt-8 text-lg font-semibold">All staff</h2>
      <div className="mt-3">
        <UserList kind="staff" />
      </div>
    </StaffPage>
  ),
});

type Created = { username: string; email: string; role: string };

/** New moderator/admin from just an email and a password, to hand to a representative. */
function CreateStaff() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"moderator" | "admin">("moderator");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<Created | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const body = { email, password, role, ...(fullName.trim() ? { fullName } : {}) };
      const account = await api<Created>("/admin/users/staff", "POST", body);
      setCreated(account);
      toast.success(`Created ${account.role} account`);
      setEmail("");
      setPassword("");
      setFullName("");
      await queryClient.invalidateQueries({ queryKey: userKeys.all });
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not create the account");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-lg border p-4 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold">
        <UserPlus className="size-4 text-brand-blue" /> Create a staff account
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Share the email and password with the representative privately. They sign in with the email
        (or the username shown after creating) and can change the password from their account page.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="s-email">Email</Label>
          <Input id="s-email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
          {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-password">Password (8+ characters)</Label>
          <Input id="s-password" type="text" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 font-mono" />
          {errors["password"] && <p className="text-xs text-destructive">{errors["password"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-role">Role</Label>
          <select id="s-role" value={role} onChange={(e) => setRole(e.target.value as "moderator" | "admin")} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="moderator">Moderator: events, payments, posts, committees</option>
            <option value="admin">Admin: approvals, members, staff, lists</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-name">Display name (optional)</Label>
          <Input id="s-name" placeholder="e.g. Event team, Sylhet" value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-11" />
        </div>
      </div>
      <Button type="submit" disabled={busy} className="mt-4 h-11 rounded-md">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Create account
      </Button>
      {created && (
        <p className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm dark:border-emerald-900 dark:bg-emerald-950/50">
          Created <strong className="capitalize">{created.role}</strong> account <strong>@{created.username}</strong> ({created.email}).
        </p>
      )}
    </form>
  );
}
