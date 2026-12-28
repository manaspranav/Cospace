"use client";

import { useEffect, useRef } from "react";

// A confirmation box. The browser's <dialog> keeps keyboard focus inside and closes on Escape.
export default function ConfirmDialog({
  title,
  text,
  action,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  action: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      aria-label={title}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-[#E8E0EF] bg-white p-6 text-left text-[#292333] shadow-[0_24px_56px_-18px_rgba(41,35,51,0.28)]"
    >
      <h2 className="text-base font-semibold text-[#292333]">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#756B80]">{text}</p>
      <div className="mt-6 flex justify-end gap-2.5">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="rounded-xl border border-[#E8E0EF] bg-white px-4 py-2 text-sm font-medium text-[#292333] transition-colors hover:bg-[#EEE7F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-[#943449] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7A293B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#943449]"
        >
          {action}
        </button>
      </div>
    </dialog>
  );
}
