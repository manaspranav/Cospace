"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, RotateCcw } from "lucide-react";
import { readActionWarning, savePendingWarning } from "@/frontend/lib/pending-warning";
import { archiveRoom, restoreRoom } from "@/frontend/services/rooms";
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
      const res = archived
        ? await restoreRoom(roomId)
        : await archiveRoom(roomId);
      if (res.ok) {
        const warning = await readActionWarning(res);
        if (!archived) {
          if (warning) savePendingWarning(warning);
          router.push("/workspaces");
          return;
        }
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
            ? "inline-flex items-center gap-1.5 rounded-xl border border-[#D7C9E4] bg-white px-3.5 py-2 text-sm font-medium text-[#6D4B83] transition-colors hover:bg-[#EEE7F6] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83]"
            : "inline-flex items-center gap-1.5 rounded-xl border border-[#EAC4CD] bg-white px-3.5 py-2 text-sm font-medium text-[#943449] transition-colors hover:bg-[#FBF1F3] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#943449]"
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
        <p role="alert" className="mt-2 text-sm text-[#943449]">
          {error}
        </p>
      )}
    </div>
  );
}
