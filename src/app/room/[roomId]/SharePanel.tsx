"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";

// The Share button and the drawer it opens for invites, members and settings.
export default function SharePanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="h-9 rounded-lg bg-[#3D8277] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#326b62]"
      >
        Share
      </button>

      {/* Hidden rather than removed, so an invite link stays after closing. */}
      <div className={open ? "fixed inset-0 z-10" : "hidden"}>
        <div className="absolute inset-0 bg-slate-900/30" onClick={() => setOpen(false)} />
        <aside
          role="dialog"
          aria-label="Share and settings"
          className="absolute inset-y-0 right-0 w-full max-w-sm overflow-y-auto bg-white p-6 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Share and settings</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Close
            </button>
          </div>
          {children}
        </aside>
      </div>
    </>
  );
}