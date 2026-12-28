"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

// Opened from the member circles. The content stays mounted while closed, so
// presence check-ins and reaction pop-ups keep working.
export default function PeoplePanel({
  names,
  children,
}: {
  names: string[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) =>
      !root.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);

  const tones = [
    "bg-[#EAF0FF] text-[#3E5DD4]",
    "bg-[#F2EFFD] text-[#5B4CD1]",
    "bg-[#EEF2FA] text-[#171A35]",
  ];

  return (
    <div ref={root}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`People (${names.length})`}
        title="People in this room"
        onClick={() => setOpen(!open)}
        className="flex -space-x-2 rounded-full p-0.5 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8]"
      >
        {names.slice(0, 3).map((name, i) => (
          <span
            key={i}
            className={`grid h-8 w-8 place-items-center rounded-full border-2 border-white text-xs font-semibold shadow-[0_1px_2px_rgba(23,26,53,0.08)] ${tones[i % tones.length]}`}
          >
            {name.slice(0, 1).toUpperCase()}
          </span>
        ))}
        {names.length > 3 && (
          <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-[#F2F4FA] text-[11px] font-semibold text-[#687086]">
            +{names.length - 3}
          </span>
        )}
      </button>
      <aside
        className={
          open
            ? "fixed right-3 top-16 z-30 max-h-[70dvh] w-72 overflow-y-auto rounded-2xl border border-[#E7E9F1] bg-white p-4 shadow-[0_20px_48px_-16px_rgba(23,26,53,0.2)]"
            : "invisible fixed h-0 w-0 overflow-hidden [&_[aria-live]]:visible"
        }
      >
        <button
          type="button"
          aria-label="Close people"
          onClick={() => setOpen(false)}
          className="float-right rounded-lg p-1 text-[#687086] transition-colors hover:bg-[#F2F4FA] hover:text-[#171A35]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        {children}
        <h3 className="mt-4 border-t border-[#E7E9F1] pt-3 text-xs font-semibold text-[#687086]">
          All members ({names.length})
        </h3>
        <ul className="mt-1.5 space-y-1">
          {names.map((name, i) => (
            <li key={i} className="truncate py-0.5 text-sm text-[#171A35]">
              {name}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
