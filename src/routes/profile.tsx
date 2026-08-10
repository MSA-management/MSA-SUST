import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import { ImagePlus, Plus, X } from "lucide-react";
import heroImage from "@/assets/hero.jpg";
import { avatarFor } from "@/lib/msa-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Update your association profile: photo, workplace, bio, achievements, and skill tags.",
      },
      { property: "og:title", content: "My Profile — Mymensingh Student Association" },
      { property: "og:description", content: "Keep your member profile current." },
    ],
  }),
  component: Profile,
});

function Profile() {
  const [avatar, setAvatar] = useState<string>(avatarFor("Tanvir Ahmed"));
  const [tags, setTags] = useState(["Mentorship", "Photography", "Public Speaking"]);
  const [newTag, setNewTag] = useState("");

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 24 }}
        className="overflow-hidden rounded-3xl border bg-card"
      >
        <div className="relative h-40 sm:h-52">
          <img
            src={heroImage}
            alt="Profile cover"
            width={1600}
            height={1000}
            className="size-full object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-t from-card to-transparent" />
        </div>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-4 px-6 pb-6 sm:flex sm:items-end">
          <label className="group -mt-12 block cursor-pointer">
            <img
              src={avatar}
              alt="Your avatar"
              className="size-24 rounded-2xl border-4 border-card bg-secondary object-cover"
            />
            <span className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
              <ImagePlus className="size-3" /> Change photo
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setAvatar(URL.createObjectURL(file));
                  toast.success("Photo updated");
                }
              }}
            />
          </label>
          <div className="min-w-0 pb-1">
            <h1 className="truncate text-2xl font-extrabold tracking-tight">Tanvir Ahmed</h1>
            <p className="truncate text-sm text-muted-foreground">
              Alumni · Computer Science & Engineering · Batch 2019
            </p>
          </div>
        </div>
      </motion.div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          toast.success("Profile saved");
        }}
        className="mt-6 space-y-4 rounded-3xl border bg-card p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="p-work">Workplace / Company</Label>
            <Input id="p-work" defaultValue="Therap BD" className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-loc">Sylhet location</Label>
            <Input id="p-loc" defaultValue="Zindabazar" className="rounded-xl" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-bio">Bio</Label>
          <Textarea
            id="p-bio"
            className="min-h-28 rounded-xl"
            defaultValue="Software engineer and association volunteer. Happy to mentor students on interviews and portfolios."
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-ach">Achievements</Label>
          <Textarea
            id="p-ach"
            className="min-h-24 rounded-xl"
            defaultValue="Organised Annual Reunion 2025 · Led the mentorship pilot with 40 students"
          />
        </div>

        <div className="space-y-2">
          <Label>Skills & interests</Label>
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <motion.span key={t} layout>
                <Badge variant="secondary" className="gap-1 rounded-full py-1 pl-3 pr-1.5">
                  {t}
                  <button
                    type="button"
                    aria-label={`Remove ${t}`}
                    onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                    className="rounded-full p-0.5 hover:bg-background/60"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              </motion.span>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder="Add a tag"
              className="rounded-xl"
            />
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                const t = newTag.trim();
                if (t && !tags.includes(t)) setTags((prev) => [...prev, t]);
                setNewTag("");
              }}
            >
              <Plus className="size-4" /> Add
            </Button>
          </div>
        </div>

        <Button type="submit" className="w-full rounded-xl">
          Save changes
        </Button>
      </form>
    </div>
  );
}