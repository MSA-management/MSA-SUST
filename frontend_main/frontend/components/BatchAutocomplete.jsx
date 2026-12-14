// components/BatchAutocomplete.jsx
"use client";

import { useMemo, useState } from "react";
import { getBatches } from "@/lib/batches";

export default function BatchAutocomplete({ value, onChange, name = "batch" }) {
  const [open, setOpen] = useState(false);
  const allBatches = useMemo(() => getBatches(), []);

  const suggestions = useMemo(() => {
    if (!value) return allBatches.slice(0, 8);
    return allBatches.filter((b) => b.includes(value)).slice(0, 8);
  }, [value, allBatches]);

  const handleSelect = (batch) => {
    onChange({ target: { name, value: batch } });
    setOpen(false);
  };

  return (
    <div className="relative">
      <input
        name={name}
        type="text"
        autoComplete="off"
        required
        placeholder="e.g. 23 for 2023-24"
        value={value}
        onChange={(e) => {
          onChange(e);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-blue dark:border-neutral-700 dark:bg-neutral-900"
      />

      {open && suggestions.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-neutral-200 bg-white shadow-md dark:border-neutral-700 dark:bg-neutral-900">
          {suggestions.map((b) => (
            <li key={b}>
              <button
                type="button"
                onMouseDown={() => handleSelect(b)}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-brand-blue/10 hover:text-brand-blue"
              >
                {b}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}