"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, RotateCcw } from "lucide-react";
import ConfirmDialog from "./ConfirmDialog";

// Archives an active room, or restores an archived one.
export default function ArchiveButton({
  roomId,
  archived,
}: {
  roomId: string;
  archived: boolean;
}) {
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
        className={
          archived
            ? "inline-flex items-center gap-1.5 rounded-xl border border-[#D5DDF9] bg-white px-3.5 py-2 text-sm font-medium text-[#3E5DD4] transition-colors hover:bg-[#EAF0FF] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8]"
            : "inline-flex items-center gap-1.5 rounded-xl border border-[#FECDCA] bg-white px-3.5 py-2 text-sm font-medium text-[#B42318] transition-colors hover:bg-[#FEF3F2] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318]"
        }
      >
        {archived ? (
          <RotateCcw size={15} aria-hidden="true" />
        ) : (
          <Archive size={15} aria-hidden="true" />
        )}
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
        <p role="alert" className="mt-2 text-sm text-[#B42318]">
          {error}
        </p>
      )}
    </div>
  );
}
