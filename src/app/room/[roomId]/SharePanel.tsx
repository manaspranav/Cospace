"use client";

import { useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

// A header button and the drawer it opens. A closed <dialog> stays mounted,
// so a new invite link is still there when the panel is reopened.
export default function SharePanel({ label, title, subtitle, secondary, children }: {
  label: string;
  title: string;
  subtitle: string;
  secondary?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => ref.current?.showModal()} className={`h-9 rounded-lg px-3 text-sm font-semibold ${secondary ? "border border-[#e9e9ee] bg-white hover:bg-[#f7f7f8]" : "bg-[#17132e] text-white hover:bg-[#2d2852]"}`}>
        {label}
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        // A click on the dimmed area lands on the dialog itself.
        onClick={(e) => e.target === e.currentTarget && close()}
        className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-[26rem] bg-[#f7f7f8] p-0 text-[#17132e] shadow-2xl backdrop:bg-[#17132e]/40"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-[#e9e9ee] bg-white px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
              <p className="text-xs text-slate-600">{subtitle}</p>
            </div>
            <button type="button" aria-label="Close" onClick={close} className="rounded-lg p-2 hover:bg-[#f7f7f8]">
              <X className="h-4 w-4" />
            </button>
          </header>
          <div className="flex-1 space-y-4 overflow-y-auto p-4">{children}</div>
        </div>
      </dialog>
    </>
  );
}
