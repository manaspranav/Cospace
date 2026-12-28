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
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-[#E7E9F1] bg-white p-6 text-left text-[#171A35] shadow-[0_20px_50px_-16px_rgba(23,26,53,0.22)]"
    >
      <h2 className="text-base font-semibold text-[#171A35]">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#687086]">{text}</p>
      <div className="mt-6 flex justify-end gap-2.5">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="rounded-xl border border-[#E7E9F1] bg-white px-4 py-2 text-sm font-medium text-[#171A35] transition-colors hover:bg-[#F2F4FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-[#B42318] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#912018] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318]"
        >
          {action}
        </button>
      </div>
    </dialog>
  );
}
