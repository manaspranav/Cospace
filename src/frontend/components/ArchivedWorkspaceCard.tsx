"use client";

import { useState } from "react";
import { Archive, Calendar, Clock, RotateCcw, Trash2, Users } from "lucide-react";
import { formatActivityLabel, formatCreatedLabel } from "@/frontend/lib/format-time";
import { restoreRoom } from "@/frontend/services/rooms";
import DeleteWorkspaceDialog from "./DeleteWorkspaceDialog";

export type ArchivedCardData = {
  id: string;
  name: string;
  createdAt: string;
  archivedAt: string;
  memberCount: number;
  ownerName: string;
};

export default function ArchivedWorkspaceCard({
  workspace,
  canManage,
  onRemoved,
}: {
  workspace: ArchivedCardData;
  canManage: boolean;
  onRemoved?: (id: string, reason: "restored" | "deleted", warning?: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [askingDelete, setAskingDelete] = useState(false);
  const [error, setError] = useState("");
  const [doneMessage, setDoneMessage] = useState<{ kind: "ok" | "warn"; text: string } | null>(null);

  async function handleRestore() {
    setBusy(true);
    setError("");
    try {
      const res = await restoreRoom(workspace.id);
      if (res.ok) {
        if (onRemoved) {
          onRemoved(workspace.id, "restored");
          return;
        }
        setDoneMessage({ kind: "ok", text: "Workspace restored to active list." });
        return;
      }
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Could not restore this workspace.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  }

  function handleDeleted(warning?: string) {
    if (onRemoved) {
      onRemoved(workspace.id, "deleted", warning);
      return;
    }
    setDoneMessage(
      warning
        ? { kind: "warn", text: warning }
        : { kind: "ok", text: "Workspace permanently deleted." }
    );
  }

  if (doneMessage) {
    return (
      <li
        role={doneMessage.kind === "warn" ? "alert" : "status"}
        className={`rounded-2xl border border-dashed px-5 py-6 text-center text-sm font-medium ${
          doneMessage.kind === "warn"
            ? "border-[#E7C996] bg-[#FFF8EB] text-[#7A4E0B]"
            : "border-[#D7C9E4] bg-[#FAF7FD] text-[#6D4B83]"
        }`}
      >
        {doneMessage.text}
      </li>
    );
  }

  return (
    <li className="cs-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        <span
          aria-hidden="true"
          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]"
        >
          <Archive className="h-5 w-5" />
        </span>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold text-[#292333]">
              {workspace.name}
            </h3>
            <span className="rounded-full bg-[#F5F0FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#756B80]">
              Archived
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#756B80]">
            <span className="inline-flex items-center gap-1.5" suppressHydrationWarning>
              <Calendar className="h-3.5 w-3.5 text-[#6D4B83]" aria-hidden="true" />
              {formatCreatedLabel(workspace.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1.5" suppressHydrationWarning>
              <Clock className="h-3.5 w-3.5 text-[#6D4B83]" aria-hidden="true" />
              {formatActivityLabel("Archived", workspace.archivedAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {workspace.memberCount}{" "}
              {workspace.memberCount === 1 ? "member" : "members"}
            </span>
            <span>Owner: {workspace.ownerName}</span>
          </div>

          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-[#943449]">
              {error}
            </p>
          )}
        </div>
      </div>

      {canManage ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            disabled={busy}
            onClick={handleRestore}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7C9E4] bg-white px-3.5 py-2 text-xs font-semibold text-[#6D4B83] transition-colors hover:bg-[#EEE7F6] disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? "Restoring..." : "Restore"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setAskingDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAC4CD] bg-white px-3.5 py-2 text-xs font-semibold text-[#943449] transition-colors hover:bg-[#FBF1F3] disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </button>
        </div>
      ) : (
        <span className="self-end text-xs font-medium text-[#756B80] sm:self-center">
          Archived by owner · saved data kept
        </span>
      )}

      {askingDelete && (
        <DeleteWorkspaceDialog
          roomId={workspace.id}
          roomName={workspace.name}
          onClose={() => setAskingDelete(false)}
          onDeleted={handleDeleted}
        />
      )}
    </li>
  );
}
