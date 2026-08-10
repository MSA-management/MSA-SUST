import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft, ChevronRight, X, Images } from "lucide-react";
import { GALLERY, type GalleryFolder } from "@/lib/msa-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Photo Gallery — Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Photo folders from past association events: reunions, freshers orientation, cultural nights, and picnics.",
      },
      { property: "og:title", content: "Photo Gallery — Mymensingh Student Association" },
      { property: "og:description", content: "Memories from past association events." },
    ],
  }),
  component: Gallery,
});

function Gallery() {
  const [folder, setFolder] = useState<GalleryFolder | null>(null);
  const [index, setIndex] = useState(0);

  const photos = folder?.photos ?? [];
  const step = (d: number) => setIndex((i) => (i + d + photos.length) % photos.length);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Photo Gallery</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Organised by event. Open a folder to browse in fullscreen.
        </p>
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GALLERY.map((f, i) => (
          <motion.button
            key={f.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.06, type: "spring", stiffness: 220, damping: 24 }}
            onClick={() => {
              setFolder(f);
              setIndex(0);
            }}
            className="card-hover overflow-hidden rounded-2xl border bg-card text-left"
          >
            <img
              src={f.cover}
              alt={f.title}
              loading="lazy"
              width={1200}
              height={800}
              className="h-40 w-full object-cover"
            />
            <div className="p-4">
              <h2 className="truncate font-semibold">{f.title}</h2>
              <div className="mt-2 flex items-center gap-2">
                <Badge variant="secondary" className="rounded-full">
                  {f.year}
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Images className="size-3" /> {f.photos.length} photos
                </span>
              </div>
            </div>
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {folder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex flex-col bg-background/85 backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold">{folder.title}</p>
                <p className="text-xs text-muted-foreground">
                  {index + 1} / {photos.length}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close gallery"
                className="rounded-xl"
                onClick={() => setFolder(null)}
              >
                <X className="size-5" />
              </Button>
            </div>

            <div className="relative flex flex-1 items-center justify-center px-4">
              <Button
                variant="secondary"
                size="icon"
                aria-label="Previous photo"
                className="absolute left-4 rounded-full"
                onClick={() => step(-1)}
              >
                <ChevronLeft className="size-5" />
              </Button>
              <AnimatePresence mode="wait">
                <motion.img
                  key={index}
                  src={photos[index]?.src}
                  alt={photos[index]?.caption ?? folder.title}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 260, damping: 26 }}
                  className="max-h-[65vh] w-auto max-w-full rounded-2xl border object-contain"
                />
              </AnimatePresence>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Next photo"
                className="absolute right-4 rounded-full"
                onClick={() => step(1)}
              >
                <ChevronRight className="size-5" />
              </Button>
            </div>

            <p className="pb-3 text-center text-sm text-muted-foreground">
              {photos[index]?.caption}
            </p>
            <div className="flex justify-center gap-2 overflow-x-auto p-4">
              {photos.map((p, i) => (
                <button
                  key={i}
                  onClick={() => setIndex(i)}
                  className={
                    "size-16 shrink-0 overflow-hidden rounded-xl border-2 transition-colors " +
                    (i === index ? "border-primary" : "border-transparent opacity-60")
                  }
                >
                  <img
                    src={p.src}
                    alt={p.caption}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}