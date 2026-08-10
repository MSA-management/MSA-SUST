import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ShieldCheck, ChevronUp } from "lucide-react";
import { useMsa, ROLE_LABEL, type Role } from "@/lib/msa-store";
import { cn } from "@/lib/utils";

const ROLES: Role[] = ["member", "gs", "vp", "pubsec"];

export function RoleSwitcher() {
  const { role, setRole, isLeader } = useMsa();
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
            className="glass w-64 rounded-2xl p-2 shadow-[0_20px_60px_-30px_var(--glow)]"
          >
            <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Preview permissions
            </p>
            {ROLES.map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors",
                  role === r
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {ROLE_LABEL[r]}
                {r !== "member" && (
                  <span className="text-[10px] font-bold uppercase opacity-70">Leader</span>
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "glass flex items-center gap-2 rounded-full py-2.5 pl-3 pr-4 text-sm font-semibold shadow-[0_20px_60px_-30px_var(--glow)] transition-colors",
          isLeader && "border-primary/50 text-primary",
        )}
      >
        <ShieldCheck className="size-4" />
        <span className="max-w-[9rem] truncate">{ROLE_LABEL[role]}</span>
        <ChevronUp className={cn("size-4 transition-transform", open && "rotate-180")} />
      </motion.button>
    </div>
  );
}