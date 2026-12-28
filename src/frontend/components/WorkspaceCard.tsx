"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { archiveRoom, leaveRoom } from "@/frontend/services/rooms";
import {
  Archive,
  ArrowRight,
  Clock,
  ExternalLink,
  LogOut,
  MoreVertical,
  Trash2,
  Users,
} from "lucide-react";
import {
  formatActivityLabel,
  formatCreatedLabel,
} from "@/frontend/lib/format-time";
import ConfirmDialog from "./ConfirmDialog";
import DeleteWorkspaceDialog from "./DeleteWorkspaceDialog";
import WorkspaceCover from "./WorkspaceCover";

export type WorkspaceCardData = {
  id: string;
  name: string;
  role: string;
  createdAt: string;
  updatedAt?: string | null;
  lastActiveAt?: string | null;
  memberCount?: number;
  ownerName?: string;
};

export default function WorkspaceCard({
  workspace,
  coverHeight = "h-24",
  ctaLabel = "Open Whiteboard",
  onRemoved,
}: {
  workspace: WorkspaceCardData;
  coverHeight?: string;
  ctaLabel?: string;
  onRemoved?: (id: string, reason: "archived" | "deleted" | "left") => void;
}) {
  const isOwner = workspace.role === "owner";
  const [menuOpen, setMenuOpen] = useState(false);
  const [askingArchive, setAskingArchive] = useState(false);
  const [askingDelete, setAskingDelete] = useState(false);
  const [askingLeave, setAskingLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [removed, setRemoved] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function handleArchive() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await archiveRoom(workspace.id);
      if (res.ok) {
        if (onRemoved) {
          onRemoved(workspace.id, "archived");
          return;
        }
        setFeedback({ kind: "ok", text: "Workspace archived." });
        setRemoved(true);
        return;
      }
      const data = await res.json().catch(() => null);
      setFeedback({
        kind: "err",
        text: data?.error ?? "Could not archive workspace.",
      });
    } catch {
      setFeedback({ kind: "err", text: "Network problem. Please try again." });
    }
    setBusy(false);
  }

  function handleDeleted() {
    if (onRemoved) {
      onRemoved(workspace.id, "deleted");
      return;
    }
    setRemoved(true);
    setFeedback({ kind: "ok", text: "Workspace permanently deleted." });
  }

  async function handleLeave() {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await leaveRoom(workspace.id);
      if (res.status === 204 || res.ok) {
        if (onRemoved) {
          onRemoved(workspace.id, "left");
          return;
        }
        setFeedback({ kind: "ok", text: "Removed from your workspace list." });
        setRemoved(true);
        return;
      }
      const data = await res.json().catch(() => null);
      setFeedback({
        kind: "err",
        text: data?.error ?? "Could not leave workspace.",
      });
    } catch {
      setFeedback({ kind: "err", text: "Network problem. Please try again." });
    }
    setBusy(false);
  }

  if (removed) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-dashed border-[#D7C9E4] bg-[#FAF7FD] p-6 text-center text-sm font-medium text-[#6D4B83]">
        {feedback?.text ?? "Updating workspaces..."}
      </div>
    );
  }

  const createdLabel = formatCreatedLabel(workspace.createdAt);
  const activeLabel =
    formatActivityLabel("Last active", workspace.lastActiveAt) ??
    formatActivityLabel("Updated", workspace.updatedAt);

  return (
    <article className="cs-card-interactive group relative flex flex-col overflow-hidden">
      {/* Entire card is clickable via stretched Link */}
      <Link
        href={`/room/${workspace.id}`}
        aria-label={`Open ${workspace.name}`}
        className="absolute inset-0 z-0 rounded-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83]"
      />

      {/* Cover */}
      <WorkspaceCover
        seed={workspace.id}
        label={workspace.name}
        className={coverHeight}
      />

      {/* Three-dot action menu floating above stretched link */}
      <div ref={menuRef} className="absolute right-3 top-3 z-20">
        <button
          type="button"
          aria-label={`Actions for ${workspace.name}`}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          disabled={busy}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
          className="grid h-8 w-8 place-items-center rounded-xl bg-white/90 text-[#292333] shadow-[0_2px_8px_rgba(41,35,51,0.14)] backdrop-blur-sm transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6D4B83]"
        >
          <MoreVertical className="h-4 w-4" aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-10 z-30 w-48 overflow-hidden rounded-xl border border-[#E8E0EF] bg-white p-1.5 shadow-[0_16px_38px_-10px_rgba(41,35,51,0.24)]"
          >
            <Link
              href={`/room/${workspace.id}`}
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#292333] transition-colors hover:bg-[#EEE7F6]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#6D4B83]" aria-hidden="true" />
              Open Workspace
            </Link>

            {isOwner ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                    setAskingArchive(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#292333] transition-colors hover:bg-[#EEE7F6]"
                >
                  <Archive className="h-3.5 w-3.5 text-[#6D4B83]" aria-hidden="true" />
                  Archive Workspace
                </button>
                <div className="my-1 border-t border-[#E8E0EF]" />
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                    setAskingDelete(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#943449] transition-colors hover:bg-[#FBF1F3]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete Workspace
                </button>
              </>
            ) : (
              <>
                <div className="my-1 border-t border-[#E8E0EF]" />
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                    setAskingLeave(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#943449] transition-colors hover:bg-[#FBF1F3]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove from My Workspaces
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Card body */}
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-[15px] font-semibold text-[#292333] group-hover:text-[#6D4B83]">
              {workspace.name}
            </h3>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                isOwner
                  ? "bg-[#EEE7F6] text-[#492F5B]"
                  : "bg-[#F5F0FA] text-[#756B80]"
              }`}
            >
              {workspace.role}
            </span>
          </div>

          <div className="mt-2 space-y-1 text-xs text-[#756B80]">
            {activeLabel && (
              <p className="flex items-center gap-1.5 font-medium text-[#6D4B83]">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate" suppressHydrationWarning>
                  {activeLabel}
                </span>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
              {createdLabel && <span suppressHydrationWarning>{createdLabel}</span>}
              {typeof workspace.memberCount === "number" && (
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3" aria-hidden="true" />
                  {workspace.memberCount}
                </span>
              )}
            </div>
          </div>

          {feedback?.kind === "err" && (
            <p role="alert" className="pointer-events-auto mt-2 text-xs text-[#943449]">
              {feedback.text}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#E8E0EF] pt-3 text-xs font-semibold text-[#6D4B83]">
          <span>{ctaLabel}</span>
          <ArrowRight
            size={14}
            className="transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </div>
      </div>

      {askingArchive && (
        <div className="pointer-events-auto relative z-40">
          <ConfirmDialog
            title={`Archive "${workspace.name}"?`}
            text="This room will be hidden from active lists and invite links will stop working. All saved data is preserved and you can restore it anytime from Archives."
            action="Archive workspace"
            onCancel={() => setAskingArchive(false)}
            onConfirm={() => {
              setAskingArchive(false);
              handleArchive();
            }}
          />
        </div>
      )}

      {askingDelete && (
        <div className="pointer-events-auto relative z-40">
          <DeleteWorkspaceDialog
            roomId={workspace.id}
            roomName={workspace.name}
            onClose={() => setAskingDelete(false)}
            onDeleted={handleDeleted}
          />
        </div>
      )}

      {askingLeave && (
        <div className="pointer-events-auto relative z-40">
          <ConfirmDialog
            title="Leave this workspace?"
            text={`Are you sure you want to leave ${workspace.name}? It will disappear from your workspace list. You can rejoin later using a valid invitation link or room code.`}
            action="Leave Workspace"
            onCancel={() => setAskingLeave(false)}
            onConfirm={() => {
              setAskingLeave(false);
              handleLeave();
            }}
          />
        </div>
      )}
    </article>
  );
}
