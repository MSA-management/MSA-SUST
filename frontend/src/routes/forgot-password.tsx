import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Forgot password — Mymensingh Student Association" }] }),
  component: ForgotPassword,
});

/**
 * Ask the association to reset your password. A moderator (or an admin, for staff accounts)
 * sets a temporary password and sends it to you privately; you change it at next sign-in.
 */
function ForgotPassword() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      await api("/password-reset/requests", "POST", {
        login: String(form.get("login")),
        contact: String(form.get("contact") ?? ""),
        message: String(form.get("message") ?? ""),
      });
      setSent(true);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(err instanceof ApiError ? err.message : "Could not send the request. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 sm:px-6">
      <div className="rounded-lg border bg-card p-6 sm:p-8">
        <span className="grid size-11 place-items-center rounded-md bg-brand-blue/10 text-brand-blue">
          <KeyRound className="size-5" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold">Forgot your password?</h1>

        {sent ? (
          <div className="mt-4 space-y-4 text-sm">
            <p className="flex gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/50">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              Request sent. If the account exists, a moderator will send you a temporary password
              privately. You will be asked to choose a new one when you sign in with it.
            </p>
            <Button asChild variant="outline" className="h-11 w-full rounded-md">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-2 space-y-4">
            <p className="text-sm text-muted-foreground">
              Send a request to the association. A moderator will set a temporary password and
              send it to you, so tell us how to reach you.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="f-login">Username or email</Label>
              <Input id="f-login" name="login" required autoComplete="username" className="h-11" />
              {errors["login"] && <p className="text-xs text-destructive">{errors["login"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-contact">How can we reach you?</Label>
              <Input id="f-contact" name="contact" placeholder="Phone number, or another way to contact you" maxLength={200} className="h-11" />
              <p className="text-xs text-muted-foreground">Optional. Without it we use the phone or email on your account.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-message">Message (optional)</Label>
              <Textarea id="f-message" name="message" rows={3} maxLength={500} placeholder="Anything that helps us confirm it's you" />
            </div>
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <Button type="submit" disabled={busy} className="h-11 w-full rounded-md">
              {busy && <Loader2 className="size-4 animate-spin" />} Send request
            </Button>
            <p className="text-center text-sm">
              <Link to="/auth" className="text-muted-foreground hover:text-foreground">Back to sign in</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
