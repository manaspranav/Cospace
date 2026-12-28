"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { readActionWarning } from "@/frontend/lib/pending-warning";
import { deleteRoom } from "@/frontend/services/rooms";

export default function DeleteWorkspaceDialog({
  roomId,
  roomName,
  onClose,
  onDeleted,
}: {
  roomId: string;
  roomName: string;
  onClose: () => void;
  onDeleted: (warning?: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const inFlightRef = useRef(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  const matches = typed.trim() === roomName.trim();

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!matches || busy || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setError("");

    try {
      const res = await deleteRoom(roomId, typed.trim());

      if (res.status === 204 || res.ok) {
        const warning = await readActionWarning(res);
        ref.current?.close();
        onDeleted(warning);
        return;
      }

      const data = await res.json().catch(() => null);
      setError(
        data?.error ??
          `Could not delete this workspace (HTTP ${res.status}). Please try again.`
      );
    } catch {
      setError("Network problem. Please check your connection and try again.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={() => !busy && onClose()}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      aria-label={`Delete ${roomName}`}
      className="m-auto w-[min(27rem,calc(100vw-2rem))] rounded-2xl border border-[#EAC4CD] bg-white p-6 text-left text-[#292333] shadow-[0_24px_60px_-16px_rgba(41,35,51,0.3)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FBF1F3] text-[#943449]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#292333]">
              Delete workspace permanently?
            </h2>
            <p className="text-xs text-[#756B80]">This action cannot be undone.</p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
          className="rounded-lg p-1 text-[#756B80] hover:bg-[#EEE7F6] hover:text-[#292333]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-4 text-sm leading-6 text-[#756B80]">
        Deleting <strong className="font-semibold text-[#292333]">{roomName}</strong>{" "}
        permanently removes its whiteboard, edit history, messages, shared files,
        uploaded images, member list, and all invitation links.
      </p>

      <form onSubmit={handleDelete} className="mt-5 space-y-4">
        <label className="block text-xs font-medium text-[#292333]">
          Type{" "}
          <span className="rounded bg-[#EEE7F6] px-1.5 py-0.5 font-mono font-semibold text-[#492F5B]">
            {roomName}
          </span>{" "}
          to confirm:
          <input
            type="text"
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={roomName}
            disabled={busy}
            className="cs-input mt-2"
          />
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-[#EAC4CD] bg-[#FBF1F3] px-3 py-2 text-xs font-medium text-[#943449]"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-xl border border-[#E8E0EF] bg-white px-4 py-2 text-sm font-medium text-[#292333] transition-colors hover:bg-[#EEE7F6] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!matches || busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#943449] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7A293B] disabled:opacity-45"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {busy ? "Deleting..." : "Delete permanently"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
