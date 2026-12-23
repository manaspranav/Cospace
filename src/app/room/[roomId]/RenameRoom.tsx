"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function RenameRoom({ roomId, currentName }: { roomId: string; currentName: string }) {
  const router = useRouter();
  const [name, setName] = useState(currentName);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setSaving(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName: name }),
      });
      const data = await res.json();
      if (res.ok) {
        setName(data.roomName);
        setMessage("Name saved.");
        router.refresh(); // reload the server-rendered heading
      } else {
        setMessage(data.error ?? "Could not rename the room.");
      }
    } catch {
      setMessage("Network problem. Please try again.");
    }
    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 text-left">
      <label htmlFor="rename-room" className="block text-sm font-medium text-slate-700">
        Room name
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="rename-room"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Rename"}
        </button>
      </div>
      {message && (
        <p role="status" className="mt-2 text-sm text-slate-600">
          {message}
        </p>
      )}
    </form>
  );
}