"use client";

import { useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

// A header button and the drawer it opens. A closed <dialog> stays mounted,
// so a new invite link is still there when the panel is reopened.
export default function SharePanel({
  label,
  title,
  subtitle,
  icon,
  secondary,
  children,
}: {
  label: string;
  title: string;
  subtitle: string;
  icon?: ReactNode;
  secondary?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
        className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8] ${
          secondary
            ? "border border-[#E7E9F1] bg-white text-[#171A35] shadow-[0_1px_2px_rgba(23,26,53,0.03)] hover:border-[#CFD7F6] hover:bg-[#F7F9FF]"
            : "bg-[#4F6FE8] text-white shadow-[0_2px_8px_-2px_rgba(79,111,232,0.48)] hover:bg-[#3E5DD4]"
        }`}
      >
        {icon}
        <span className="hidden sm:inline">{label}</span>
        <span className="sm:hidden">{icon ? <span className="sr-only">{label}</span> : label}</span>
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        // A click on the dimmed area lands on the dialog itself.
        onClick={(e) => e.target === e.currentTarget && close()}
        className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-[26rem] border-l border-[#E7E9F1] bg-[#F7F8FC] p-0 text-[#171A35] shadow-[0_24px_60px_-16px_rgba(23,26,53,0.28)]"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-[#E7E9F1] bg-white px-5 py-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-[#171A35]">
                {title}
              </h2>
              <p className="mt-0.5 text-xs text-[#687086]">{subtitle}</p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={close}
              className="rounded-xl p-2 text-[#687086] transition-colors hover:bg-[#F2F4FA] hover:text-[#171A35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>
          <div className="flex-1 space-y-4 overflow-y-auto p-4">{children}</div>
        </div>
      </dialog>
    </>
  );
}
