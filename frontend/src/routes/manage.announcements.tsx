import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { api, ApiError, fieldErrors } from "@/lib/api";
import { StaffPage } from "@/components/msa/staff-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { hideUnless } from "@/lib/features";

export const Route = createFileRoute("/manage/announcements")({
  beforeLoad: hideUnless("announcements", "/manage"),
  head: () => ({ meta: [{ title: "Announcements — Mymensingh Student Association" }] }),
  component: () => (
    <StaffPage title="Send an announcement" allow="staff" intro="Delivered to every member's notification bell. Members who switched announcements off won't get it.">
      <AnnouncementForm />
    </StaffPage>
  ),
});

function AnnouncementForm() {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!window.confirm("Send this announcement to all members now?")) return;
    setBusy(true);
    setErrors({});
    try {
      await api("/admin/announcements", "POST", { title, text, link });
      toast.success("Announcement sent");
      setTitle(""); setText(""); setLink("");
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err instanceof ApiError ? err.message : "Could not send");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl border bg-card p-6">
      <div className="space-y-1.5">
        <Label htmlFor="an-title">Title</Label>
        <Input id="an-title" required minLength={3} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="an-text">Text</Label>
        <Textarea id="an-text" required maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} className="min-h-28 rounded-xl" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="an-link">Link (optional)</Label>
        <Input id="an-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="/events/12 or https://..." className="rounded-xl" />
        {errors["link"] && <p className="text-xs text-destructive">{errors["link"]}</p>}
      </div>
      <Button type="submit" disabled={busy} className="min-h-11 w-full rounded-xl">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send to all members
      </Button>
    </form>
  );
}
