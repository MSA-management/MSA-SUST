import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ImagePlus, Images, Loader2, Pencil, Star, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { uploadImage } from "@/lib/image-upload";
import { cn } from "@/lib/utils";
import { eventKeys, useFeedback, type EventDetail } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const MAX_PHOTOS = 10;

/** True once a published event has ended: recap and feedback appear then. */
export const isOver = (e: EventDetail) => e.status === "published" && new Date(e.endsAt) <= new Date();

// ---------- Recap ----------

/** The recap and photos. Moderators write and edit it. */
export function EventRecap({ event: e }: { event: EventDetail }) {
  const { user } = useAuth();
  const [photo, setPhoto] = useState<string | null>(null);
  const isModerator = user?.role === "moderator";
  const empty = !e.recap && e.recapPhotos.length === 0;
  if (empty && !isModerator) return null;

  return (
    <section className="rounded-3xl border bg-card p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Images className="size-4 text-primary" /> Event recap
        </h2>
        {isModerator && <RecapDialog event={e} />}
      </div>
      {empty ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No recap yet. Write a few lines and add photos so people can see how it went.
        </p>
      ) : (
        <>
          {e.recap && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{e.recap}</p>}
          {e.recapPhotos.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {e.recapPhotos.map((url, i) => (
                <button
                  key={url}
                  onClick={() => setPhoto(url)}
                  className="aspect-[4/3] overflow-hidden rounded-xl border bg-secondary"
                  aria-label={`Open photo ${i + 1}`}
                >
                  <img src={url} alt="" loading="lazy" className="size-full object-cover transition hover:scale-105" />
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <Dialog open={!!photo} onOpenChange={(o) => !o && setPhoto(null)}>
        <DialogContent className="max-w-4xl p-2">
          <DialogTitle className="sr-only">Photo</DialogTitle>
          {photo && <img src={photo} alt="" className="max-h-[80vh] w-full rounded-lg object-contain" />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function RecapDialog({ event: e }: { event: EventDetail }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [recap, setRecap] = useState(e.recap ?? "");
  const [photos, setPhotos] = useState<string[]>(e.recapPhotos);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const reset = (o: boolean) => {
    setOpen(o);
    if (o) {
      setRecap(e.recap ?? "");
      setPhotos(e.recapPhotos);
    }
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    const room = MAX_PHOTOS - photos.length;
    const picked = [...files].slice(0, room);
    if (files.length > room) toast.info(`Only ${MAX_PHOTOS} photos fit; the rest were skipped.`);
    setUploading(true);
    try {
      for (const file of picked) {
        const url = await uploadImage("event", file);
        setPhotos((p) => [...p, url]);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const save = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    try {
      await api(`/events/${e.id}/recap`, "PUT", { recap, photos });
      toast.success("Recap saved");
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: eventKeys.detail(e.id) });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="min-h-10 rounded-xl">
          <Pencil className="size-4" /> {e.recap || e.recapPhotos.length ? "Edit recap" : "Write recap"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Event recap</DialogTitle>
            <DialogDescription>Shown on the event page right away. No approval needed.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="recap">What happened</Label>
            <Textarea
              id="recap"
              maxLength={5000}
              value={recap}
              onChange={(ev) => setRecap(ev.target.value)}
              placeholder="e.g. 140 students joined us for the reunion. Thanks to our sponsors..."
              className="min-h-32 rounded-xl"
            />
          </div>
          <div className="space-y-2">
            <Label>
              Photos ({photos.length}/{MAX_PHOTOS})
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {photos.map((url) => (
                <div key={url} className="relative aspect-[4/3] overflow-hidden rounded-lg border">
                  <img src={url} alt="" className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() => setPhotos((p) => p.filter((u) => u !== url))}
                    className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-background/90 text-foreground shadow"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label className="grid aspect-[4/3] cursor-pointer place-items-center rounded-lg border border-dashed text-xs text-muted-foreground hover:bg-secondary">
                  {uploading ? <Loader2 className="size-5 animate-spin" /> : <span className="flex flex-col items-center gap-1"><ImagePlus className="size-5" /> Add photos</span>}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="sr-only"
                    disabled={uploading}
                    onChange={(ev) => {
                      void addPhotos(ev.target.files);
                      ev.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button type="submit" disabled={busy || uploading} className="min-h-11 rounded-xl">
              {busy && <Loader2 className="size-4 animate-spin" />}
              Save recap
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Feedback ----------

/** Average rating for everyone; attendees rate; staff read the comments. */
export function EventFeedback({ event: e }: { event: EventDetail }) {
  const feedback = useFeedback(e.id);
  const f = feedback.data;
  if (!f || (f.count === 0 && !f.canGive && !f.entries)) return null;

  return (
    <section id="feedback" className="scroll-mt-28 rounded-3xl border bg-card p-6">
      <h2 className="flex items-center gap-2 font-bold">
        <Star className="size-4 text-primary" /> Feedback
      </h2>

      {f.count > 0 ? (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="shrink-0 text-center sm:w-32">
            <p className="text-4xl font-semibold">{f.average?.toFixed(1)}</p>
            <Stars value={Math.round(f.average ?? 0)} className="justify-center" />
            <p className="mt-1 text-xs text-muted-foreground">
              {f.count} rating{f.count === 1 ? "" : "s"}
            </p>
          </div>
          <ul className="flex-1 space-y-1">
            {[...f.distribution].reverse().map((d) => (
              <li key={d.rating} className="flex items-center gap-2 text-xs">
                <span className="w-3 text-muted-foreground">{d.rating}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                  <span
                    className="block h-full rounded-full bg-amber-400"
                    style={{ width: `${(d.n / f.count) * 100}%` }}
                  />
                </span>
                <span className="w-6 text-right tabular-nums text-muted-foreground">{d.n}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">No ratings yet.</p>
      )}

      {f.canGive && <FeedbackForm eventId={e.id} mine={f.mine} />}

      {f.entries && f.entries.some((x) => x.comment) && (
        <div className="mt-6 border-t pt-4">
          <h3 className="text-sm font-semibold">Comments (organisers only)</h3>
          <ul className="mt-3 space-y-3">
            {f.entries
              .filter((x) => x.comment)
              .map((x, i) => (
                <li key={i} className="rounded-xl border bg-background/50 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars value={x.rating} />
                    <span className="font-medium">{x.fullName}</span>
                    <span className="text-xs text-muted-foreground">{format(new Date(x.updatedAt), "d MMM yyyy")}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-muted-foreground">{x.comment}</p>
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("flex gap-0.5", className)} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("size-3.5", n <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
      ))}
    </span>
  );
}

function FeedbackForm({ eventId, mine }: { eventId: number; mine: { rating: number; comment: string | null } | null }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [comment, setComment] = useState(mine?.comment ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!rating) return;
    setBusy(true);
    try {
      await api(`/events/${eventId}/feedback`, "PUT", { rating, comment });
      toast.success(mine ? "Feedback updated" : "Thanks for your feedback!");
      await queryClient.invalidateQueries({ queryKey: eventKeys.feedback(eventId) });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not send");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-3 border-t pt-4">
      <p className="text-sm font-medium">{mine ? "Your rating" : "You attended. How was it?"}</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            onClick={() => setRating(n)}
            className="grid size-11 place-items-center rounded-lg hover:bg-secondary"
          >
            <Star className={cn("size-6", n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/50")} />
          </button>
        ))}
      </div>
      <Textarea
        maxLength={1000}
        value={comment}
        onChange={(ev) => setComment(ev.target.value)}
        aria-label="What should the organisers keep or improve? (optional)"
        placeholder="What should the organisers keep or improve? (optional, only they see it)"
        className="min-h-20 rounded-xl"
      />
      <Button type="submit" disabled={busy || !rating} className="min-h-11 rounded-xl">
        {busy && <Loader2 className="size-4 animate-spin" />}
        {mine ? "Update feedback" : "Send feedback"}
      </Button>
    </form>
  );
}
