import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import { KeyRound, Loader2 } from "lucide-react";
import { ApiError, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/change-password")({
  head: () => ({ meta: [{ title: "Change Password — Mymensingh Student Association" }] }),
  component: ChangePassword,
});

function ChangePassword() {
  const { user, isLoading, changePassword } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) navigate({ to: "/auth" });
  }, [isLoading, user, navigate]);

  if (!user) return null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const newPassword = String(form.get("newPassword"));
    const confirmPassword = String(form.get("confirmPassword"));
    setFormError(null);
    if (newPassword !== confirmPassword) {
      setErrors({ confirmPassword: "Passwords do not match" });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await changePassword(String(form.get("currentPassword")), newPassword, confirmPassword);
      toast.success("Password changed", { description: "Your other devices were signed out." });
      navigate({ to: "/profile" });
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(err instanceof ApiError ? err.message : "Could not change the password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 24 }}
        className="glass rounded-3xl p-6 sm:p-8"
      >
        <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <KeyRound className="size-5" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Change password</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {user.mustChangePassword
            ? "A moderator gave you a temporary password. Choose your own to continue."
            : "Enter your current password, then the new one."}
        </p>

        <form className="mt-6 space-y-4" onSubmit={submit}>
          <PasswordField
            id="currentPassword"
            label={user.mustChangePassword ? "Temporary password" : "Current password"}
            autoComplete="current-password"
            error={errors["currentPassword"]}
          />
          <PasswordField
            id="newPassword"
            label="New password"
            autoComplete="new-password"
            error={errors["newPassword"]}
          />
          <PasswordField
            id="confirmPassword"
            label="Confirm new password"
            autoComplete="new-password"
            error={errors["confirmPassword"]}
          />
          {formError && <p className="text-sm text-destructive">{formError}</p>}
          <Button type="submit" disabled={busy} className="min-h-11 w-full rounded-xl">
            {busy && <Loader2 className="size-4 animate-spin" />}
            Save new password
          </Button>
        </form>
      </motion.div>
    </div>
  );
}

function PasswordField({
  id,
  label,
  autoComplete,
  error,
}: {
  id: string;
  label: string;
  autoComplete: string;
  error?: string | undefined;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        type="password"
        required
        minLength={id === "currentPassword" ? 1 : 6}
        autoComplete={autoComplete}
        className="rounded-xl"
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
