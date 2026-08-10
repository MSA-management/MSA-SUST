import { createFileRoute } from "@tanstack/react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Mail, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Reach the association office in Sylhet by email, phone, or the online enquiry form.",
      },
      { property: "og:title", content: "Contact — Mymensingh Student Association" },
      { property: "og:description", content: "Get in touch with the association office in Sylhet." },
    ],
  }),
  component: Contact,
});

const DETAILS = [
  { icon: Mail, label: "Email", value: "office@msa.org.bd" },
  { icon: Phone, label: "Phone", value: "+880 1711 000 000" },
  { icon: MapPin, label: "Office", value: "Zindabazar, Sylhet 3100" },
];

function Contact() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Contact us</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Questions about membership, events, or the student support fund? Send us a note.
        </p>
      </header>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-3">
          {DETAILS.map((d, i) => (
            <motion.div
              key={d.label}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.07, type: "spring", stiffness: 220, damping: 24 }}
              className="card-hover flex items-center gap-3 rounded-2xl border bg-card p-5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                <d.icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{d.label}</p>
                <p className="truncate font-medium">{d.value}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            toast.success("Message sent", { description: "The committee will reply within 48 hours." });
            (e.target as HTMLFormElement).reset();
          }}
          className="glass space-y-4 rounded-2xl p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Full name</Label>
              <Input id="c-name" required placeholder="Your name" className="rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-email">Email</Label>
              <Input
                id="c-email"
                type="email"
                required
                placeholder="you@example.com"
                className="rounded-xl"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-subject">Subject</Label>
            <Input id="c-subject" required placeholder="Membership enquiry" className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-msg">Message</Label>
            <Textarea id="c-msg" required className="min-h-32 rounded-xl" placeholder="How can we help?" />
          </div>
          <Button type="submit" className="w-full rounded-xl">
            Send message
          </Button>
        </form>
      </div>
    </div>
  );
}