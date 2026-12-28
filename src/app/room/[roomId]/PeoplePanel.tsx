"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

// Opened from the member circles. The content stays mounted while closed, so
// presence check-ins and reaction pop-ups keep working.
export default function PeoplePanel({ names, children }: { names: string[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);

  const circle = "grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-[#efeff3] text-xs font-semibold";

  return (
    <div ref={root}>
      <button type="button" aria-expanded={open} aria-label={`People (${names.length})`} title="People" onClick={() => setOpen(!open)} className="flex -space-x-2">
        {names.slice(0, 3).map((name, i) => <span key={i} className={circle}>{name.slice(0, 1).toUpperCase()}</span>)}
        {names.length > 3 && <span className={circle}>+{names.length - 3}</span>}
      </button>
      <aside className={open ? "fixed right-3 top-16 z-30 max-h-[70dvh] w-64 overflow-y-auto rounded-2xl border border-[#e9e9ee] bg-white p-4 shadow-xl" : "invisible fixed h-0 w-0 overflow-hidden [&_[aria-live]]:visible"}>
        <button type="button" aria-label="Close people" onClick={() => setOpen(false)} className="float-right"><X className="h-4 w-4" /></button>
        {children}
        <h3 className="mt-4 text-xs font-semibold text-slate-500">All members ({names.length})</h3>
        {names.map((name, i) => <p key={i} className="truncate text-sm">{name}</p>)}
      </aside>
    </div>
  );
}
