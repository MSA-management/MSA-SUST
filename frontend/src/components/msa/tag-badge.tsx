import { cn } from "@/lib/utils";

/** The Alumni / Advisor tag: one quiet style for both, a dim blue pill. */
export function TagBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-brand-blue/20 bg-brand-blue/10 px-2.5 py-0.5 text-xs font-medium text-brand-blue",
        className,
      )}
    >
      {children}
    </span>
  );
}
