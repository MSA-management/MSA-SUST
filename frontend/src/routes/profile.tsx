import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, GraduationCap, ImagePlus, KeyRound, Loader2, LogOut, Pencil, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { avatarFor, HOME_DISTRICT } from "@/lib/msa-data";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { educationLine, type Education } from "@/lib/people";
import { missingProfileFields, useAuth, useLists, type User, type Visibility } from "@/lib/auth";
import { uploadImage } from "@/lib/image-upload";
import { TagBadge } from "@/components/msa/tag-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — Mymensingh Student Association" },
      { name: "description", content: "Complete and update your association profile." },
    ],
  }),
  component: Profile,
});

/** The editable profile fields, as form state (empty string = not filled in). */
type Form = {
  fullName: string;
  profession: string;
  bio: string;
  phone: string;
  address: string;
  country: string;
  session: string;
  departmentId: number;
  upazilaId: number;
  isGraduated: boolean;
  facebookUrl: string;
  linkedinUrl: string;
  emailVisibility: Visibility;
  phoneVisibility: Visibility;
  addressVisibility: Visibility;
  facebookVisibility: Visibility;
  linkedinVisibility: Visibility;
  listedInDirectory: boolean;
};

const toForm = (u: User): Form => ({
  fullName: u.fullName,
  profession: u.profession ?? "",
  bio: u.bio ?? "",
  phone: u.phone ?? "",
  address: u.address ?? "",
  country: u.country ?? "",
  session: u.session ?? "",
  departmentId: u.departmentId ?? 0,
  upazilaId: u.upazilaId ?? 0,
  isGraduated: u.isGraduated,
  facebookUrl: u.facebookUrl ?? "",
  linkedinUrl: u.linkedinUrl ?? "",
  emailVisibility: u.emailVisibility,
  phoneVisibility: u.phoneVisibility,
  addressVisibility: u.addressVisibility,
  facebookVisibility: u.facebookVisibility,
  linkedinVisibility: u.linkedinVisibility,
  listedInDirectory: u.listedInDirectory,
});

/** Only the fields that differ from the saved profile. */
function changedFields(form: Form, saved: Form): Partial<Form> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(form) as (keyof Form)[]) {
    if (form[key] !== saved[key]) out[key] = form[key];
  }
  return out as Partial<Form>;
}

const VISIBILITY_LABEL: Record<Visibility, string> = {
  public: "Everyone",
  members: "Members only",
  hidden: "Only me",
};

/** Fields counted by the completeness bar: photo, bio, profession, phone, address. */
const COMPLETENESS_TOTAL = 5;

function Profile() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !user) navigate({ to: "/auth" });
  }, [isLoading, user, navigate]);

  if (!user) return null;
  if (user.role !== "member") return <StaffAccount key={user.id} user={user} />;
  // Remount the form when the user changes, so its state starts from the saved profile.
  return <ProfileEditor key={user.id} user={user} />;
}

/**
 * Staff accounts are not member profiles: just a display name, sign-in details, password and
 * sign out. Their work happens in the dashboard.
 */
function StaffAccount({ user }: { user: User }) {
  const { updateProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user.fullName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ fullName });
      toast.success("Saved");
    } catch (err) {
      setError(fieldErrors(err)["fullName"] ?? (err instanceof ApiError ? err.message : "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 sm:px-6">
      <h1 className="text-2xl font-semibold">Your staff account</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        <span className="capitalize">{user.role}</span> · @{user.username} · {user.email}
      </p>
      <form onSubmit={save} className="mt-6 space-y-3 rounded-lg border p-4 sm:p-6">
        <Label htmlFor="sa-name">Display name</Label>
        <Input id="sa-name" required minLength={2} maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-11" />
        {error && <p className="text-xs text-destructive">{error}</p>}
        <Button type="submit" disabled={saving || fullName.trim() === user.fullName} className="h-11 rounded-md">
          {saving && <Loader2 className="size-4 animate-spin" />} Save
        </Button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild className="h-11 rounded-md">
          <Link to="/manage">Open dashboard</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-md">
          <Link to="/change-password"><KeyRound className="size-4" /> Change password</Link>
        </Button>
        <Button
          variant="outline"
          className="h-11 rounded-md"
          onClick={async () => {
            await logout();
            navigate({ to: "/" });
          }}
        >
          <LogOut className="size-4" /> Sign out
        </Button>
      </div>
    </div>
  );
}

/**
 * The member's profile as a classic settings form: each section has its title and a short
 * explanation on the left and its fields on the right. Contact fields carry their own
 * "who can see this" choice right next to them.
 */
function ProfileEditor({ user }: { user: User }) {
  const { updateProfile, logout } = useAuth();
  const lists = useLists();
  const navigate = useNavigate();
  const [form, setForm] = useState<Form>(() => toForm(user));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const department = lists.data?.departments.find((d) => d.id === user.departmentId)?.name;
  const missing = missingProfileFields(user);
  const percent = Math.round(((COMPLETENESS_TOTAL - missing.length) / COMPLETENESS_TOTAL) * 100);
  const changes = changedFields(form, toForm(user));
  const dirty = Object.keys(changes).length > 0;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!dirty) return;
    setSaving(true);
    setErrors({});
    try {
      // An empty country clears it (the server wants null, not "").
      const body = "country" in changes ? { ...changes, country: changes.country || null } : changes;
      const saved = await updateProfile(body as Partial<User>);
      setForm(toForm(saved)); // the server trims text and turns empty fields into null
      toast.success("Profile saved");
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not save the profile");
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async (file: File) => {
    setUploading(true);
    try {
      const photoUrl = await uploadImage("profile", file);
      await updateProfile({ photoUrl });
      toast.success("Photo updated");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not upload the photo");
    } finally {
      setUploading(false);
    }
  };

  const signOut = async () => {
    try {
      await logout();
      toast.success("Signed out");
      navigate({ to: "/" });
    } catch {
      toast.error("Could not sign out. Try again.");
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6">
      {/* Summary */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <img
          src={user.photoUrl ?? avatarFor(user.fullName)}
          alt=""
          className="size-20 shrink-0 rounded-full border bg-secondary object-cover"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold">{user.fullName}</h1>
            {user.isGraduated && <TagBadge>Alumni</TagBadge>}
          </div>
          <p className="truncate text-sm text-muted-foreground">
            {[department, user.session && `Session ${user.session}`].filter(Boolean).join(" · ")}
          </p>
          <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
        </div>
        {user.listedInDirectory && (
          <Button asChild variant="outline" className="h-10 w-fit rounded-md">
            <Link to="/directory/$username" params={{ username: user.username }}>
              <Eye className="size-4" /> View my profile
            </Link>
          </Button>
        )}
      </div>

      {/* Completeness */}
      <div className="mt-6 rounded-lg border p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <span className="font-medium">Profile {percent}% complete</span>
          {missing.length > 0 && <span className="text-xs text-muted-foreground">Missing: {missing.join(", ")}</span>}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-brand-blue transition-all" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <form onSubmit={save} className="mt-6 divide-y rounded-lg border bg-card">
        <Row title="Photo" text="A clear photo of your face helps batchmates recognise you. JPG, PNG or WebP, up to 2 MB.">
          <div className="flex items-center gap-4">
            <span className="relative">
              <img
                src={user.photoUrl ?? avatarFor(user.fullName)}
                alt="Your profile photo"
                className="size-16 rounded-full border bg-secondary object-cover"
              />
              {uploading && (
                <span className="absolute inset-0 grid place-items-center rounded-full bg-background/70">
                  <Loader2 className="size-5 animate-spin" />
                </span>
              )}
            </span>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-4 text-sm font-medium hover:bg-accent">
              <ImagePlus className="size-4" /> {user.photoUrl ? "Change photo" : "Upload photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = ""; // allow picking the same file again
                  if (file) void changePhoto(file);
                }}
              />
            </label>
          </div>
        </Row>

        <Row title="Basic information" text="Your name, work and a short introduction. Always public.">
          <Field id="p-name" label="Full name" required error={errors["fullName"]}>
            <Input id="p-name" value={form.fullName} onChange={(e) => set("fullName", e.target.value)} required minLength={2} className="h-10" />
          </Field>
          <Field id="p-prof" label="Profession" error={errors["profession"]} hint="Students can write: Student">
            <Input id="p-prof" value={form.profession} onChange={(e) => set("profession", e.target.value)} maxLength={100} placeholder="e.g. Software Engineer at ..." className="h-10" />
          </Field>
          <Field id="p-bio" label="Bio" error={errors["bio"]} hint={`${form.bio.length}/1000 characters`}>
            <Textarea id="p-bio" value={form.bio} onChange={(e) => set("bio", e.target.value)} maxLength={1000} placeholder="A few lines about you" className="min-h-24" />
          </Field>
        </Row>

        <Row title="Academic" text="Where you study or studied, and your home upazila. Always public.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="p-session" label="Session" required error={errors["session"]}>
              <Select value={form.session} onValueChange={(v) => set("session", v)}>
                <SelectTrigger id="p-session" className="h-10 w-full"><SelectValue placeholder="Choose session" /></SelectTrigger>
                <SelectContent>
                  {lists.data?.sessions.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field id="p-upazila" label={`Upazila (${HOME_DISTRICT} district)`} required error={errors["upazilaId"]}>
              <Select value={String(form.upazilaId)} onValueChange={(v) => set("upazilaId", Number(v))}>
                <SelectTrigger id="p-upazila" className="h-10 w-full"><SelectValue placeholder="Choose upazila" /></SelectTrigger>
                <SelectContent>
                  {lists.data?.upazilas.map((u) => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field id="p-dept" label="Department" required error={errors["departmentId"]}>
            <Select value={String(form.departmentId)} onValueChange={(v) => set("departmentId", Number(v))}>
              <SelectTrigger id="p-dept" className="h-10 w-full"><SelectValue placeholder="Choose department" /></SelectTrigger>
              <SelectContent>
                {lists.data?.departments.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <Checkbox checked={form.isGraduated} onCheckedChange={(v) => set("isGraduated", v === true)} />
            I have graduated (shows the Alumni tag)
          </label>
        </Row>

        <Row
          title="Contact details"
          text="Choose who can see each one. Members means any signed-in account, since anyone can register."
        >
          <ContactField
            id="p-email"
            label="Email"
            visibility={form.emailVisibility}
            onVisibility={(v) => set("emailVisibility", v)}
            hint="Your sign-in email. It can't be changed here."
          >
            <Input id="p-email" value={user.email} readOnly disabled className="h-10" />
          </ContactField>
          <ContactField
            id="p-phone"
            label="Phone"
            visibility={form.phoneVisibility}
            onVisibility={(v) => set("phoneVisibility", v)}
            error={errors["phone"]}
            hint="Bangladeshi mobile (01...) or, abroad, + and country code"
          >
            <Input id="p-phone" type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="01XXXXXXXXX or +49 151 2345 6789" className="h-10" />
          </ContactField>
          <ContactField
            id="p-addr"
            label="Current address"
            visibility={form.addressVisibility}
            onVisibility={(v) => set("addressVisibility", v)}
            error={errors["address"]}
          >
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <Input id="p-addr" value={form.address} onChange={(e) => set("address", e.target.value)} maxLength={300} placeholder="Area, city" className="h-10" />
              <select
                aria-label="Country"
                value={form.country}
                onChange={(e) => set("country", e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Country</option>
                {lists.data?.countries.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {errors["country"] && <p className="text-xs text-destructive">{errors["country"]}</p>}
          </ContactField>
        </Row>

        <Row title="Social links" text="Optional. Links to your own Facebook or LinkedIn profile.">
          <ContactField
            id="p-fb"
            label="Facebook"
            visibility={form.facebookVisibility}
            onVisibility={(v) => set("facebookVisibility", v)}
            error={errors["facebookUrl"]}
          >
            <Input id="p-fb" type="url" value={form.facebookUrl} onChange={(e) => set("facebookUrl", e.target.value)} placeholder="https://facebook.com/your.name" className="h-10" />
          </ContactField>
          <ContactField
            id="p-li"
            label="LinkedIn"
            visibility={form.linkedinVisibility}
            onVisibility={(v) => set("linkedinVisibility", v)}
            error={errors["linkedinUrl"]}
          >
            <Input id="p-li" type="url" value={form.linkedinUrl} onChange={(e) => set("linkedinUrl", e.target.value)} placeholder="https://linkedin.com/in/your-name" className="h-10" />
          </ContactField>
        </Row>

        <Row title="Directory" text="Whether other people can find you in the member directory.">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="text-sm">
              Show me in the member directory
              <span className="block text-xs text-muted-foreground">Turn off to hide your whole profile.</span>
            </span>
            <Switch checked={form.listedInDirectory} onCheckedChange={(v) => set("listedInDirectory", v)} />
          </label>
          <p className="flex gap-2 text-xs text-muted-foreground">
            <ShieldAlert className="size-4 shrink-0 text-amber-500" />
            Name, photo, session, department, upazila, bio and profession are always shown in the directory.
          </p>
        </Row>

        {/* Save bar: stays at the bottom of the screen while there are unsaved changes. */}
        <div className={dirty ? "sticky bottom-0 z-10 rounded-b-lg bg-background/95 backdrop-blur" : undefined}>
          <div className="flex flex-wrap items-center justify-end gap-2 p-4">
            {dirty && <span className="mr-auto text-sm text-muted-foreground">You have unsaved changes</span>}
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-md"
              disabled={!dirty || saving}
              onClick={() => {
                setForm(toForm(user));
                setErrors({});
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!dirty || saving} className="h-10 rounded-md">
              {saving && <Loader2 className="size-4 animate-spin" />} Save changes
            </Button>
          </div>
        </div>
      </form>

      <section className="mt-6 rounded-lg border bg-card">
        <Row title="Education" text="Schools, colleges and universities, like on Facebook. Shown on your profile; people can find you by institution.">
          <EducationEditor />
        </Row>
      </section>

      <section className="mt-6 divide-y rounded-lg border bg-card">
        <Row title="Account" text={`Signed in as @${user.username} (${user.email}).`}>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="h-10 rounded-md">
              <Link to="/change-password"><KeyRound className="size-4" /> Change password</Link>
            </Button>
            <Button variant="outline" className="h-10 rounded-md" onClick={signOut}>
              <LogOut className="size-4" /> Sign out
            </Button>
          </div>
        </Row>
        <DeleteAccount />
      </section>
    </div>
  );
}

/** The member's education entries: each saves on its own (not part of the profile form). */
function EducationEditor() {
  const education = useQuery({ queryKey: ["profile", "education"], queryFn: () => api<Education[]>("/profile/education") });
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const refresh = async () => {
    setEditing(null);
    await queryClient.invalidateQueries({ queryKey: ["profile", "education"] });
    void queryClient.invalidateQueries({ queryKey: ["directory"] });
  };

  const remove = async (e: Education) => {
    if (!window.confirm(`Remove ${e.institution}?`)) return;
    try {
      await api(`/profile/education/${e.id}`, "DELETE");
      toast.success("Removed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not remove");
    }
    await refresh();
  };

  if (education.isPending) return <div className="h-16 animate-pulse rounded-md border" />;
  const entries = education.data ?? [];
  return (
    <div className="space-y-3">
      {entries.length === 0 && editing !== "new" && (
        <p className="text-sm text-muted-foreground">No education added yet.</p>
      )}
      {entries.map((e) =>
        editing === e.id ? (
          <EducationForm key={e.id} entry={e} onDone={refresh} onCancel={() => setEditing(null)} />
        ) : (
          <div key={e.id} className="flex items-start gap-3 rounded-md border p-3 text-sm">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-blue/10 text-brand-blue">
              <GraduationCap className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{e.institution}</span>
              <span className="block text-muted-foreground">{educationLine(e)}</span>
            </span>
            <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={`Edit ${e.institution}`} onClick={() => setEditing(e.id!)}>
              <Pencil className="size-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="size-9 hover:text-destructive" aria-label={`Remove ${e.institution}`} onClick={() => remove(e)}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ),
      )}
      {editing === "new" ? (
        <EducationForm onDone={refresh} onCancel={() => setEditing(null)} />
      ) : (
        entries.length < 10 && (
          <Button type="button" variant="outline" className="h-10 rounded-md" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Add education
          </Button>
        )
      )}
    </div>
  );
}

function EducationForm({ entry, onDone, onCancel }: { entry?: Education; onDone: () => Promise<unknown>; onCancel: () => void }) {
  const lists = useLists();
  const [institution, setInstitution] = useState(entry?.institution ?? "");
  const [degree, setDegree] = useState(entry?.degree ?? "");
  const [subject, setSubject] = useState(entry?.subject ?? "");
  const [startYear, setStartYear] = useState(entry?.startYear?.toString() ?? "");
  const [endYear, setEndYear] = useState(entry?.endYear?.toString() ?? "");
  const [studying, setStudying] = useState(!!entry && entry.startYear !== null && entry.endYear === null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setErrors({});
    const year = (v: string) => (v ? Number(v) : null);
    const body = { institution, degree, subject, startYear: year(startYear), endYear: studying ? null : year(endYear) };
    try {
      if (entry) await api(`/profile/education/${entry.id}`, "PUT", body);
      else await api("/profile/education", "POST", body);
      toast.success(entry ? "Education saved" : "Education added");
      await onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const key = entry ? `e${entry.id}` : "enew";
  return (
    <form onSubmit={submit} className="space-y-3 rounded-md border bg-background p-3">
      <Field id={`${key}-inst`} label="School, college or university" required error={errors["institution"]}>
        <Input id={`${key}-inst`} required minLength={2} maxLength={150} value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="e.g. University of Dhaka" className="h-10" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${key}-deg`} label="Degree" required error={errors["degree"]}>
          <select id={`${key}-deg`} required value={degree} onChange={(e) => setDegree(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="" disabled>Choose degree</option>
            {lists.data?.degrees.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </Field>
        <Field id={`${key}-sub`} label="Subject" error={errors["subject"]}>
          <Input id={`${key}-sub`} maxLength={100} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Physics, Science group" className="h-10" />
        </Field>
        <Field id={`${key}-start`} label="Start year" error={errors["startYear"]}>
          <Input id={`${key}-start`} type="number" inputMode="numeric" min={1950} max={2100} value={startYear} onChange={(e) => setStartYear(e.target.value)} className="h-10" />
        </Field>
        <Field id={`${key}-end`} label="End year" error={errors["endYear"]}>
          <Input id={`${key}-end`} type="number" inputMode="numeric" min={1950} max={2100} value={studying ? "" : endYear} disabled={studying} onChange={(e) => setEndYear(e.target.value)} className="h-10" />
        </Field>
      </div>
      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <Checkbox checked={studying} onCheckedChange={(v) => setStudying(v === true)} />
        I study here now
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy} className="h-10 rounded-md">
          {busy && <Loader2 className="size-4 animate-spin" />} Save
        </Button>
        <Button type="button" variant="outline" className="h-10 rounded-md" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function DeleteAccount() {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      toast.success("Your account was deleted");
      navigate({ to: "/" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete the account");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Row
      title="Delete account"
      text="Removes you from the directory and signs you out everywhere. You won't be able to sign in again; ask an admin if you want it restored."
    >
      <AlertDialog onOpenChange={() => setError(null)}>
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="h-10 w-fit rounded-md border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive">
            Delete my account
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <form onSubmit={confirm} className="space-y-4">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                Enter your password to confirm. Your posts and registrations stay on record.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl"
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <AlertDialogFooter>
              <AlertDialogCancel className="min-h-11 rounded-xl">Cancel</AlertDialogCancel>
              <Button
                type="submit"
                variant="destructive"
                disabled={busy}
                className="min-h-11 rounded-xl"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                Delete account
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </Row>
  );
}

/** One section of the form: title and explanation on the left, fields on the right. */
function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 p-4 sm:p-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p>
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-brand-red"> *</span>}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

/** A contact field with its "who can see this" choice beside it (below it on phones). */
function ContactField({
  id,
  label,
  visibility,
  onVisibility,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  visibility: Visibility;
  onVisibility: (v: Visibility) => void;
  error?: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
        {children}
        <Select value={visibility} onValueChange={(v) => onVisibility(v as Visibility)}>
          <SelectTrigger aria-label={`Who can see your ${label.toLowerCase()}`} className="h-10 w-full">
            <Eye className="size-4 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(VISIBILITY_LABEL) as Visibility[]).map((v) => (
              <SelectItem key={v} value={v}>
                {VISIBILITY_LABEL[v]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
