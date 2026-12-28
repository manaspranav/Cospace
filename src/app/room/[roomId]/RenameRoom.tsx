"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil } from "lucide-react";

export default function RenameRoom({
  roomId,
  currentName,
}: {
  roomId: string;
  currentName: string;
}) {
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
        className="cs-btn cs-secondary px-2.5 text-xs text-[#756B80] hover:text-[#292333]"
      >
        <Pencil className="h-3 w-3" aria-hidden="true" />
        <span className="hidden sm:inline">Rename</span>
      </button>
      {saved && (
        <span
          role="status"
          className="absolute left-0 top-10 z-20 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#292333] px-3 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          <Check className="h-3.5 w-3.5 text-[#BDA6D3]" aria-hidden="true" />
          Name saved
        </span>
      )}
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={close} />
          <form
            onSubmit={handleSubmit}
            className="fixed left-3 right-3 top-16 z-20 rounded-2xl border border-[#E8E0EF] bg-white p-4 shadow-[0_18px_40px_-14px_rgba(41,35,51,0.2)] sm:absolute sm:left-0 sm:right-auto sm:top-10 sm:w-80"
          >
            <label
              htmlFor="rename-room"
              className="block text-sm font-semibold text-[#292333]"
            >
              Rename room
            </label>
            <input
              id="rename-room"
              autoFocus
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!valid}
              className="cs-input mt-2"
            />
            <p
              role={error ? "alert" : undefined}
              className={`mt-2 text-xs ${
                error ? "text-[#943449]" : "text-[#756B80]"
              }`}
            >
              {error || "Use 3 to 80 characters."}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={close}
                disabled={saving}
                className="cs-btn px-3 text-sm text-[#756B80] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!valid || saving}
                className="cs-btn cs-primary px-4 text-sm"
              >
                {saving ? "Saving…" : "Save name"}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
