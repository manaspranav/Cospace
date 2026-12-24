"use client";

import { useEffect, useRef } from "react";

// A confirmation box. The browser's <dialog> keeps keyboard focus inside and closes on Escape.
export default function ConfirmDialog({ title, text, action, onConfirm, onCancel }: {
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
    <dialog ref={ref} onClose={onCancel} aria-label={title} className="m-auto w-[min(22rem,calc(100vw-2rem))] rounded-2xl bg-white p-5 text-left text-[#202A2E] shadow-2xl backdrop:bg-[#202A2E]/40">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" autoFocus onClick={onCancel} className="rounded-lg border border-[#e4e1d8] px-4 py-2 text-sm font-medium hover:bg-[#F5F3ED]">Cancel</button>
        <button type="button" onClick={onConfirm} className="rounded-lg bg-[#a8482f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8f3c27]">{action}</button>
      </div>
    </dialog>
  );
}
