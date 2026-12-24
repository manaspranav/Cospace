"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "./ConfirmDialog";

// Archives an active room, or restores an archived one.
export default function ArchiveButton({ roomId, archived }: { roomId: string; archived: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  async function handleClick() {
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
        onClick={archived ? handleClick : () => setAsking(true)}
        disabled={busy}
        className="rounded-lg border border-[#e8c4b8] px-4 py-2 text-sm font-medium text-[#a8482f] hover:bg-[#fbefeb] disabled:opacity-60"
      >
        {archived ? "Restore" : "Archive room"}
      </button>
      {asking && (
        <ConfirmDialog
          title="Archive this room?"
          text="Nobody can open it until you restore it, and invite links will stop working."
          action="Archive room"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            handleClick();
          }}
        />
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}