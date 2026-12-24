"use client";

import { useState, type ReactNode } from "react";
import { Users } from "lucide-react";

// Folds away to give the whiteboard the space. The content stays mounted,
// so presence check-ins and reaction pop-ups keep working while it is closed.
export default function PeoplePanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex h-9 items-center gap-2 rounded-lg border border-[#e9e9ee] bg-white px-3 text-sm font-semibold hover:bg-[#f7f7f8]">
        <Users className="h-4 w-4" />
        People
      </button>
      <aside className={open ? "fixed right-3 top-16 z-30 max-h-[70dvh] w-60 overflow-y-auto rounded-2xl border border-[#e9e9ee] bg-white p-4 shadow-xl" : "invisible fixed h-0 w-0 overflow-hidden [&_[aria-live]]:visible"}>
        {children}
      </aside>
    </>
  );
}
