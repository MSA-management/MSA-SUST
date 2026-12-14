import { useEffect, useState } from "react";

/** Live days / hours / minutes / seconds until a date. */
export function Countdown({ date }: { date: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, new Date(date).getTime() - now);
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff / 3600000) % 24);
  const m = Math.floor((diff / 60000) % 60);
  const s = Math.floor((diff / 1000) % 60);
  return (
    <div className="grid grid-cols-4 gap-2">
      {[
        { v: d, l: "days" },
        { v: h, l: "hrs" },
        { v: m, l: "min" },
        { v: s, l: "sec" },
      ].map((u) => (
        <div key={u.l} className="rounded-xl border bg-secondary/50 py-2 text-center">
          <p className="text-lg font-bold tabular-nums">{String(u.v).padStart(2, "0")}</p>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{u.l}</p>
        </div>
      ))}
    </div>
  );
}
