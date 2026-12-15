import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { ApiError, fieldErrors } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  EVENT_TYPES,
  fromLocalInput,
  toLocalInput,
  useProviders,
  type EventInput,
  type EventType,
  type PaymentAccount,
} from "@/lib/events";
import { uploadImage } from "@/lib/image-upload";
import { Button } from "@/components/ui/button";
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

/** Form state: dates as datetime-local strings, numbers as text, so inputs stay editable. */
type Draft = {
  title: string;
  type: EventType;
  description: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  coverUrl: string | null;
  capacity: string;
  hasDeadline: boolean;
  registrationDeadline: string;
  paid: boolean;
  fee: string;
  paymentAccounts: PaymentAccount[];
};

const toDraft = (e?: EventInput): Draft => ({
  title: e?.title ?? "",
  type: e?.type ?? "other",
  description: e?.description ?? "",
  startsAt: toLocalInput(e?.startsAt ?? null),
  endsAt: toLocalInput(e?.endsAt ?? null),
  venue: e?.venue ?? "",
  coverUrl: e?.coverUrl ?? null,
  capacity: e?.capacity ? String(e.capacity) : "",
  hasDeadline: !!e?.registrationDeadline,
  registrationDeadline: toLocalInput(e?.registrationDeadline ?? null),
  paid: !!e?.fee,
  fee: e?.fee ? String(e.fee) : "",
  paymentAccounts: e?.paymentAccounts.length
    ? e.paymentAccounts
    : [{ provider: "bKash", accountNumber: "" }],
});

const toInput = (d: Draft): EventInput => ({
  title: d.title,
  type: d.type,
  description: d.description,
  startsAt: fromLocalInput(d.startsAt) ?? "",
  endsAt: fromLocalInput(d.endsAt) ?? "",
  venue: d.venue,
  coverUrl: d.coverUrl,
  capacity: d.capacity ? Number(d.capacity) : null,
  fee: d.paid && d.fee ? Number(d.fee) : null,
  registrationDeadline: d.hasDeadline ? fromLocalInput(d.registrationDeadline) : null,
  paymentAccounts: d.paid ? d.paymentAccounts : [],
});

/**
 * Create / edit form for events. `note` explains what saving does (approval, revision).
 */
export function EventForm({
  initial,
  submitLabel,
  note,
  onSubmit,
}: {
  initial?: EventInput;
  submitLabel: string;
  note: ReactNode;
  onSubmit: (input: EventInput) => Promise<void>;
}) {
  const providers = useProviders();
  const [d, setD] = useState<Draft>(() => toDraft(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setD((p) => ({ ...p, [key]: value }));
  const setAccount = (i: number, patch: Partial<PaymentAccount>) =>
    set(
      "paymentAccounts",
      d.paymentAccounts.map((a, j) => (j === i ? { ...a, ...patch } : a)),
    );

  const changeCover = async (file: File) => {
    setUploading(true);
    try {
      set("coverUrl", await uploadImage("event", file));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not upload the image");
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await onSubmit(toInput(d));
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      toast.error(
        Object.keys(fields).length
          ? "Please fix the highlighted fields."
          : err instanceof ApiError
            ? err.message
            : "Could not save",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <Section title="Basics">
        <Field id="ev-title" label="Title" error={errors["title"]}>
          <Input
            id="ev-title"
            required
            minLength={3}
            maxLength={150}
            value={d.title}
            onChange={(e) => set("title", e.target.value)}
            className="rounded-xl"
          />
        </Field>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Type of event</legend>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Type of event">
            {EVENT_TYPES.map((t) => (
              <label
                key={t.value}
                className={cn(
                  "flex min-h-11 cursor-pointer flex-col rounded-xl border px-3 py-2 text-sm transition-colors hover:border-brand-blue/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  d.type === t.value && "border-brand-blue bg-brand-blue/5",
                )}
              >
                <input
                  type="radio"
                  name="event-type"
                  value={t.value}
                  checked={d.type === t.value}
                  onChange={() => set("type", t.value)}
                  className="sr-only"
                />
                <span className="font-medium">{t.label}</span>
                <span className="text-xs text-muted-foreground">{t.hint}</span>
              </label>
            ))}
          </div>
          {d.type === "sports" && (
            <p className="text-xs text-muted-foreground">
              Sports events get a teams and match schedule page for the conveners.
            </p>
          )}
        </fieldset>
        <Field id="ev-desc" label="Description" error={errors["description"]}>
          <Textarea
            id="ev-desc"
            required
            maxLength={5000}
            value={d.description}
            onChange={(e) => set("description", e.target.value)}
            className="min-h-32 rounded-xl"
          />
        </Field>
        <Field id="ev-venue" label="Venue" error={errors["venue"]}>
          <Input
            id="ev-venue"
            required
            minLength={2}
            maxLength={200}
            value={d.venue}
            onChange={(e) => set("venue", e.target.value)}
            className="rounded-xl"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <DateTimeField
            id="ev-start"
            legend="Event starts"
            hint="The day and time the event begins."
            value={d.startsAt}
            onChange={(v) => set("startsAt", v)}
            error={errors["startsAt"]}
          />
          <DateTimeField
            id="ev-end"
            legend="Event ends"
            hint="Must be after the start."
            value={d.endsAt}
            minDate={d.startsAt.split("T")[0]}
            onChange={(v) => set("endsAt", v)}
            error={errors["endsAt"]}
          />
        </div>
      </Section>

      <Section title="Cover image">
        <label className="group block cursor-pointer">
          <div className="relative grid aspect-[16/7] place-items-center overflow-hidden rounded-2xl border border-dashed bg-secondary/50">
            {d.coverUrl ? (
              <img src={d.coverUrl} alt="Event cover" className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                <ImagePlus className="size-6" /> Add a cover image (optional)
              </span>
            )}
            {uploading && (
              <span className="absolute inset-0 grid place-items-center bg-background/70">
                <Loader2 className="size-6 animate-spin" />
              </span>
            )}
          </div>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void changeCover(file);
            }}
          />
        </label>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>JPG, PNG or WebP, up to 2 MB. Wide images look best.</span>
          {d.coverUrl && (
            <Button type="button" variant="ghost" size="sm" onClick={() => set("coverUrl", null)}>
              Remove
            </Button>
          )}
        </div>
        {errors["coverUrl"] && <p className="text-xs text-destructive">{errors["coverUrl"]}</p>}
      </Section>

      <Section title="Registration">
        <Field id="ev-cap" label="Seats (leave empty for no limit)" error={errors["capacity"]}>
          <Input
            id="ev-cap"
            type="number"
            inputMode="numeric"
            min={1}
            value={d.capacity}
            onChange={(e) => set("capacity", e.target.value)}
            className="rounded-xl sm:max-w-48"
          />
        </Field>
        <Toggle
          label="Registration deadline"
          hint="Without one, registration stays open until the event ends."
          checked={d.hasDeadline}
          onChange={(v) => set("hasDeadline", v)}
        />
        {d.hasDeadline && (
          <DateTimeField
            id="ev-deadline"
            legend="Register by"
            hint="Registration closes at this date and time."
            value={d.registrationDeadline}
            maxDate={d.endsAt.split("T")[0]}
            onChange={(v) => set("registrationDeadline", v)}
            error={errors["registrationDeadline"]}
            className="sm:max-w-md"
          />
        )}
      </Section>

      <Section title="Fee">
        <Toggle
          label="Paid event"
          hint="Members pay by mobile banking; a moderator confirms each payment by hand."
          checked={d.paid}
          onChange={(v) => set("paid", v)}
        />
        {d.paid && (
          <>
            <Field id="ev-fee" label="Fee (taka)" error={errors["fee"]}>
              <Input
                id="ev-fee"
                type="number"
                inputMode="numeric"
                min={1}
                required
                value={d.fee}
                onChange={(e) => set("fee", e.target.value)}
                className="rounded-xl sm:max-w-48"
              />
            </Field>
            <div className="space-y-2">
              <Label>Accounts members pay to</Label>
              {d.paymentAccounts.map((a, i) => (
                <div key={a.id ?? `new-${i}`} className="flex gap-2">
                  <Select value={a.provider} onValueChange={(v) => setAccount(i, { provider: v })}>
                    <SelectTrigger className="w-32 shrink-0 rounded-xl" aria-label="Provider">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(providers.data ?? [a.provider]).map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    aria-label="Account number"
                    inputMode="tel"
                    required
                    pattern="01\d{9}"
                    title="11-digit number starting with 01"
                    placeholder="01XXXXXXXXX"
                    value={a.accountNumber}
                    onChange={(e) => setAccount(i, { accountNumber: e.target.value })}
                    className="min-w-0 rounded-xl"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove account"
                    disabled={d.paymentAccounts.length === 1}
                    className="size-11 shrink-0 rounded-xl"
                    onClick={() =>
                      set(
                        "paymentAccounts",
                        d.paymentAccounts.filter((_, j) => j !== i),
                      )
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
              {Object.entries(errors)
                .filter(([k]) => k.startsWith("paymentAccounts"))
                .map(([k, v]) => (
                  <p key={k} className="text-xs text-destructive">
                    {v}
                  </p>
                ))}
              {d.paymentAccounts.length < 5 && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-xl"
                  onClick={() =>
                    set("paymentAccounts", [
                      ...d.paymentAccounts,
                      { provider: "bKash", accountNumber: "" },
                    ])
                  }
                >
                  <Plus className="size-4" /> Add account
                </Button>
              )}
            </div>
          </>
        )}
      </Section>

      <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4 text-sm text-muted-foreground">
        {note}
      </div>
      <Button type="submit" disabled={busy || uploading} className="min-h-11 w-full rounded-xl">
        {busy && <Loader2 className="size-4 animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-3xl border bg-card p-6">
      <h2 className="font-bold">{title}</h2>
      {children}
    </section>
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

/**
 * A date and a time as two labelled inputs, so it is clear what to pick. The value is one
 * datetime-local string ("2026-12-20T18:30"), as the rest of the form expects.
 */
function DateTimeField({
  id,
  legend,
  hint,
  value,
  onChange,
  error,
  minDate,
  maxDate,
  className,
}: {
  id: string;
  legend: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  minDate?: string | undefined;
  maxDate?: string | undefined;
  className?: string;
}) {
  const [date = "", time = ""] = value.split("T");
  const join = (nextDate: string, nextTime: string) =>
    onChange(nextDate || nextTime ? `${nextDate}T${nextTime}` : "");
  return (
    <fieldset className={cn("space-y-2 rounded-2xl border p-4", className)}>
      <legend className="px-1 text-sm font-semibold">{legend}</legend>
      <p className="text-xs text-muted-foreground">{hint}</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-date`}>Date</Label>
          <Input
            id={`${id}-date`}
            type="date"
            required
            min={minDate || undefined}
            max={maxDate || undefined}
            value={date}
            onChange={(e) => join(e.target.value, time)}
            className="rounded-xl"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-time`}>Time</Label>
          <Input
            id={`${id}-time`}
            type="time"
            required
            value={time}
            onChange={(e) => join(date, e.target.value)}
            className="rounded-xl"
          />
        </div>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2">
      <span className="text-sm">
        {label}
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
