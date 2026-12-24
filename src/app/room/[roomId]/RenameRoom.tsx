"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function RenameRoom({ roomId, currentName }: { roomId: string; currentName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(currentName);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const length = name.trim().length;
  const valid = length >= 3 && length <= 80; // same limits as the server

  const close = () => !saving && setOpen(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!valid || saving) return;
    setError("");
    setSaving(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName: name }),
      });
      const data = await res.json();
      if (res.ok) {
        setOpen(false);
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
        router.refresh(); // reload the server-rendered heading
      } else {
        setError(data.error ?? "Could not rename the room.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setSaving(false);
  }

  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && close()}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setName(currentName);
          setError("");
          setOpen(!open);
        }}
        className="cs-btn cs-secondary px-3 text-xs"
      >
        ✎ Rename
      </button>
      {saved && <span role="status" className="absolute left-0 top-10 z-20 whitespace-nowrap rounded-lg bg-[#202A2E] px-3 py-1.5 text-xs text-white">✓ Name saved</span>}
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={close} />
          <form onSubmit={handleSubmit} className="fixed left-3 right-3 top-16 z-20 rounded-xl border border-[#e4e1d8] bg-white p-4 shadow-xl sm:absolute sm:left-0 sm:right-auto sm:top-10 sm:w-80">
            <label htmlFor="rename-room" className="block text-sm font-semibold">Rename room</label>
            <input
              id="rename-room"
              autoFocus
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!valid}
              className="mt-2 h-10 w-full rounded-lg border border-[#e4e1d8] px-3 text-sm outline-none focus:border-[#3D8277] focus:ring-2 focus:ring-[#DDEBE5]"
            />
            <p role={error ? "alert" : undefined} className={`mt-2 text-xs ${error ? "text-[#a8482f]" : "text-slate-500"}`}>
              {error || "Use 3 to 80 characters."}
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={close} disabled={saving} className="cs-btn px-3 text-sm disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={!valid || saving} className="cs-btn cs-primary px-4 text-sm">{saving ? "Saving…" : "Rename"}</button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
