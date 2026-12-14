import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import { GraduationCap, Loader2 } from "lucide-react";
import { ApiError, fieldErrors } from "@/lib/api";
import { useAuth, useLists, type User } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/msa/password-input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign In or Register — Mymensingh Student Association" },
      {
        name: "description",
        content: "Sign in to your association account or register as a member.",
      },
    ],
  }),
  component: Auth,
});

/** Where to go after signing in: a temporary password must be replaced first. */
/** Staff land on their dashboard; members on their profile. */
const nextPage = (user: User) =>
  user.mustChangePassword ? "/change-password" : user.role === "member" ? "/profile" : "/manage";

function Auth() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Already signed in: nothing to do here.
  useEffect(() => {
    if (user) navigate({ to: nextPage(user) });
  }, [user, navigate]);

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-2">
      <motion.aside
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: "spring", stiffness: 180, damping: 22 }}
        className="hidden flex-col justify-between rounded-3xl border bg-card p-10 lg:flex"
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <GraduationCap className="size-6" />
        </span>
        <div>
          <h2 className="text-2xl font-semibold">
            One association.
            <br />
            Every batch, one directory.
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">
            Register once and stay visible to your batchmates, teachers, and the alumni network
            living in Sylhet.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">Sylhet Chapter</p>
      </motion.aside>

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 24 }}
        className="glass rounded-3xl p-6 sm:p-8"
      >
        <Tabs defaultValue="signin">
          <TabsList className="w-full rounded-xl">
            <TabsTrigger value="signin" className="flex-1 rounded-lg">
              Sign In
            </TabsTrigger>
            <TabsTrigger value="register" className="flex-1 rounded-lg">
              Register
            </TabsTrigger>
          </TabsList>

          <TabsContent value="signin" className="mt-6">
            <SignInForm onDone={(u) => navigate({ to: nextPage(u) })} />
          </TabsContent>

          <TabsContent value="register" className="mt-6">
            <RegisterForm onDone={(u) => navigate({ to: nextPage(u) })} />
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}

function SignInForm({ onDone }: { onDone: (user: User) => void }) {
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const user = await login(String(form.get("login")), String(form.get("password")));
      toast.success(`Welcome back, ${user.fullName.split(" ")[0]}`);
      onDone(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <Field id="s-login" label="Username or email">
        <Input id="s-login" name="login" required autoComplete="username" className="rounded-xl" />
      </Field>
      <Field id="s-pass" label="Password">
        <PasswordInput
          id="s-pass"
          name="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className="rounded-xl"
        />
      </Field>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <SubmitButton busy={busy}>Sign In</SubmitButton>
      <p className="text-center text-sm">
        <Link to="/forgot-password" className="text-brand-blue hover:underline">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}

function RegisterForm({ onDone }: { onDone: (user: User) => void }) {
  const { register } = useAuth();
  const lists = useLists();
  const [departmentId, setDepartmentId] = useState("");
  const [upazilaId, setUpazilaId] = useState("");
  const [isGraduated, setIsGraduated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const listsMissing =
    lists.isSuccess && (lists.data.departments.length === 0 || lists.data.upazilas.length === 0);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const local: Record<string, string> = {};
    if (!form.get("session")) local["session"] = "Choose your session";
    if (!departmentId) local["departmentId"] = "Choose your department";
    if (!upazilaId) local["upazilaId"] = "Choose your upazila";
    if (form.get("password") !== form.get("confirmPassword")) {
      local["confirmPassword"] = "Passwords do not match";
    }
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) return;

    setBusy(true);
    try {
      const user = await register({
        fullName: String(form.get("fullName")),
        username: String(form.get("username")),
        email: String(form.get("email")),
        session: String(form.get("session")),
        departmentId: Number(departmentId),
        upazilaId: Number(upazilaId),
        isGraduated,
        password: String(form.get("password")),
        confirmPassword: String(form.get("confirmPassword")),
      });
      toast.success("Account created", { description: "Now complete your profile." });
      onDone(user);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(err instanceof ApiError ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  if (listsMissing) {
    return (
      <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        Registration opens once an admin adds the department and upazila lists. Please check back
        soon.
      </p>
    );
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="r-name" label="Full name" error={errors["fullName"]}>
          <Input id="r-name" name="fullName" required autoComplete="name" className="rounded-xl" />
        </Field>
        <Field id="r-username" label="Username" error={errors["username"]}>
          <Input
            id="r-username"
            name="username"
            required
            minLength={3}
            maxLength={30}
            pattern="[a-zA-Z0-9_.]+"
            title="Letters, numbers, dot and underscore"
            autoComplete="username"
            className="rounded-xl"
          />
        </Field>
        <Field id="r-email" label="Email" error={errors["email"]}>
          <Input
            id="r-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="rounded-xl"
          />
        </Field>
        <Field id="r-session" label="Session" error={errors["session"]}>
          <Select name="session" required>
            <SelectTrigger id="r-session" className="min-h-11 rounded-xl">
              <SelectValue placeholder={lists.isPending ? "Loading…" : "Choose session"} />
            </SelectTrigger>
            <SelectContent>
              {lists.data?.sessions.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="r-dept" label="Department" error={errors["departmentId"]}>
          <Select value={departmentId} onValueChange={setDepartmentId}>
            <SelectTrigger id="r-dept" className="rounded-xl">
              <SelectValue placeholder={lists.isPending ? "Loading…" : "Choose department"} />
            </SelectTrigger>
            <SelectContent>
              {lists.data?.departments.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="r-upazila" label="Upazila" error={errors["upazilaId"]}>
          <Select value={upazilaId} onValueChange={setUpazilaId}>
            <SelectTrigger id="r-upazila" className="rounded-xl">
              <SelectValue placeholder={lists.isPending ? "Loading…" : "Choose upazila"} />
            </SelectTrigger>
            <SelectContent>
              {lists.data?.upazilas.map((u) => (
                <SelectItem key={u.id} value={String(u.id)}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="r-pass" label="Password" error={errors["password"]}>
          <PasswordInput
            id="r-pass"
            name="password"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="At least 6 characters"
            className="rounded-xl"
          />
        </Field>
        <Field id="r-pass2" label="Confirm password" error={errors["confirmPassword"]}>
          <PasswordInput
            id="r-pass2"
            name="confirmPassword"
            required
            minLength={6}
            autoComplete="new-password"
            className="rounded-xl"
          />
        </Field>
      </div>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3">
        <Checkbox checked={isGraduated} onCheckedChange={(v) => setIsGraduated(v === true)} />
        <span className="text-sm">I have graduated (shows an Alumni tag)</span>
      </label>

      {formError && <p className="text-sm text-destructive">{formError}</p>}
      <SubmitButton busy={busy}>Create account</SubmitButton>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <Button type="submit" disabled={busy} className="min-h-11 w-full rounded-xl">
      {busy && <Loader2 className="size-4 animate-spin" />}
      {children}
    </Button>
  );
}
