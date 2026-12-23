"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Archives an active room, or restores an archived one.
export default function ArchiveButton({ roomId, archived }: { roomId: string; archived: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    if (
      !archived &&
      !window.confirm("Archive this room? Nobody can open it until you restore it, and invite links will stop working.")
    ) {
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/archive`, {
        method: archived ? "DELETE" : "POST",
      });
      if (res.ok) {
        if (!archived) router.push("/workspaces");
        router.refresh();
        return;
      }
      setError("Could not update the room.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
      >
        {archived ? "Restore" : "Archive room"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}