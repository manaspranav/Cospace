"use client";

import { useState, type ReactNode } from "react";

// Folds away to give the whiteboard the space. The content stays mounted,
// so presence check-ins and reaction pop-ups keep working while it is closed.
export default function PeoplePanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="absolute bottom-3 left-3 z-10 rounded-lg border border-[#e9e9ee] bg-white px-3 py-2 text-sm font-semibold shadow">
        {open ? "Close people" : "People"}
      </button>
      <aside className={open ? "absolute bottom-16 left-3 z-10 max-h-[65%] w-60 overflow-y-auto rounded-2xl border border-[#e9e9ee] bg-white p-4 shadow-xl" : "invisible absolute h-0 w-0 overflow-hidden [&_[aria-live]]:visible"}>
        {children}
      </aside>
    </>
  );
}
