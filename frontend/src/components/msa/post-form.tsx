import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ImagePlus, Loader2 } from "lucide-react";
import { ApiError, fieldErrors } from "@/lib/api";
import { uploadImage } from "@/lib/image-upload";
import type { Audience, PostInput } from "@/lib/posts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Write or edit an achievement or blog: title, plain text, one optional image, audience. */
export function PostForm({ initial, kind, submitLabel, note, onSubmit }: {
  initial?: PostInput; kind: string; submitLabel: string; note: string; onSubmit: (input: PostInput) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(initial?.imageUrl ?? null);
  const [audience, setAudience] = useState<Audience>(initial?.audience ?? "public");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const pickImage = async (file: File) => {
    setUploading(true);
    try {
      setImageUrl(await uploadImage("post", file));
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
      await onSubmit({ title, body, imageUrl, audience });
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5 rounded-3xl border bg-card p-6">
      <div className="space-y-1.5">
        <Label htmlFor="p-title">{kind === "Achievement" ? "Headline" : "Title"}</Label>
        <Input id="p-title" required minLength={3} maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl" />
        {errors["title"] && <p className="text-xs text-destructive">{errors["title"]}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-body">{kind === "Achievement" ? "Details" : "Text"}</Label>
        <Textarea id="p-body" required maxLength={20000} value={body} onChange={(e) => setBody(e.target.value)} className="min-h-56 rounded-xl" />
        <p className="text-xs text-muted-foreground">Plain text. Leave an empty line between paragraphs.</p>
        {errors["body"] && <p className="text-xs text-destructive">{errors["body"]}</p>}
      </div>
      <div className="space-y-1.5">
        <Label>Image (optional)</Label>
        <label className="relative grid aspect-[16/9] cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed bg-secondary/50">
          {imageUrl ? <img src={imageUrl} alt="" className="size-full object-cover" /> : <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground"><ImagePlus className="size-6" /> Add an image</span>}
          {uploading && <span className="absolute inset-0 grid place-items-center bg-background/70"><Loader2 className="size-6 animate-spin" /></span>}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pickImage(f); }} />
        </label>
        {imageUrl && <Button type="button" variant="ghost" size="sm" onClick={() => setImageUrl(null)}>Remove image</Button>}
        {errors["imageUrl"] && <p className="text-xs text-destructive">{errors["imageUrl"]}</p>}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Who can see it</legend>
        {(["public", "members"] as const).map((a) => (
          <label key={a} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm ${audience === a ? "border-primary bg-primary/5" : ""}`}>
            <input type="radio" name="audience" className="accent-primary" checked={audience === a} onChange={() => setAudience(a)} />
            {a === "public" ? "Public — anyone" : "Members — signed-in members only"}
          </label>
        ))}
      </fieldset>
      <p className="rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm text-muted-foreground">{note}</p>
      <Button type="submit" disabled={busy || uploading} className="min-h-11 w-full rounded-xl">{busy && <Loader2 className="size-4 animate-spin" />}{submitLabel}</Button>
    </form>
  );
}
