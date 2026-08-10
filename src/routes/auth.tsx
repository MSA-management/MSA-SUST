import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import { GraduationCap, Upload } from "lucide-react";
import { useMsa } from "@/lib/msa-store";
import { DEPARTMENTS, BATCHES, HOMETOWNS, SYLHET_LOCATIONS } from "@/lib/msa-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
        content:
          "Sign in to your association account or register as a student, alumni, or teacher member.",
      },
      { property: "og:title", content: "Sign In or Register — Mymensingh Student Association" },
      { property: "og:description", content: "Join the association member network." },
    ],
  }),
  component: Auth,
});

function Auth() {
  const { setSignedIn } = useMsa();
  const navigate = useNavigate();
  const [photo, setPhoto] = useState<string | null>(null);

  const complete = (message: string) => {
    setSignedIn(true);
    toast.success(message);
    navigate({ to: "/profile" });
  };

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
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
            One association.
            <br />
            Every batch, one directory.
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">
            Register once and stay visible to your batchmates, teachers, and the alumni network
            living in Sylhet.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">Sylhet Chapter · 1,240+ verified members</p>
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
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                complete("Signed in");
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="s-email">Email</Label>
                <Input id="s-email" type="email" required placeholder="you@msa.org.bd" className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-pass">Password</Label>
                <Input id="s-pass" type="password" required placeholder="••••••••" className="rounded-xl" />
              </div>
              <Button type="submit" className="w-full rounded-xl">
                Sign In
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="register" className="mt-6">
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                complete("Registration submitted for review");
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="r-name">Full name</Label>
                  <Input id="r-name" required className="rounded-xl" placeholder="Tanvir Ahmed" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="r-email">Email</Label>
                  <Input id="r-email" type="email" required className="rounded-xl" placeholder="you@example.com" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="r-pass">Password</Label>
                  <Input id="r-pass" type="password" required className="rounded-xl" placeholder="••••••••" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="r-reg">Registration no</Label>
                  <Input id="r-reg" required className="rounded-xl" placeholder="MSA-2019-1043" />
                </div>
                <div className="space-y-1.5">
                  <Label>Role</Label>
                  <Select defaultValue="Student">
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Student", "Alumni", "Teacher"].map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Department</Label>
                  <Select defaultValue={DEPARTMENTS[0]!}>
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DEPARTMENTS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Batch</Label>
                  <Select defaultValue={BATCHES[0]!}>
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BATCHES.map((b) => (
                        <SelectItem key={b} value={b}>
                          {b}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Hometown</Label>
                  <Select defaultValue={HOMETOWNS[0]!}>
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {HOMETOWNS.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Sylhet location tag</Label>
                  <Select defaultValue={SYLHET_LOCATIONS[0]!}>
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SYLHET_LOCATIONS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="r-photo">Photo</Label>
                <div className="flex items-center gap-4 rounded-2xl border border-dashed p-4">
                  {photo ? (
                    <img
                      src={photo}
                      alt="Uploaded profile preview"
                      className="size-16 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="grid size-16 place-items-center rounded-xl bg-secondary text-muted-foreground">
                      <Upload className="size-5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <Input
                      id="r-photo"
                      type="file"
                      accept="image/*"
                      className="rounded-xl"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setPhoto(URL.createObjectURL(file));
                      }}
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Square JPG or PNG, up to 2MB.
                    </p>
                  </div>
                </div>
              </div>

              <Button type="submit" className="w-full rounded-xl">
                Create account
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}