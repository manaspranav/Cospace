"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  DoorOpen,
  ExternalLink,
  LogOut,
  MoreVertical,
  Users,
  X,
} from "lucide-react";
import ButtonLink from "@/frontend/components/ButtonLink";
import ConfirmDialog from "@/frontend/components/ConfirmDialog";
import { formatActivityLabel, formatCreatedLabel } from "@/frontend/lib/format-time";
import { leaveRoom } from "@/frontend/services/rooms";

export type SharedWorkspaceItem = {
  id: string;
  name: string;
  role: string;
  createdAt: string;
  updatedAt: string | null;
  lastActiveAt: string | null;
  memberCount: number;
  ownerName: string;
};

function SharedWorkspaceRow({
  workspace,
  onLeft,
}: {
  workspace: SharedWorkspaceItem;
  onLeft: (workspace: SharedWorkspaceItem) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [askingLeave, setAskingLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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

  async function handleLeave() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await leaveRoom(workspace.id);
      if (res.status === 204 || res.ok) {
        onLeft(workspace);
        return;
      }
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Could not leave this workspace. Please try again.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  }

  const activeLabel =
    formatActivityLabel("Last active", workspace.lastActiveAt) ??
    formatActivityLabel("Updated", workspace.updatedAt);

  return (
    <li className="cs-card-interactive group relative flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      {/* Entire row is clickable via stretched Link */}
      <Link
        href={`/room/${workspace.id}`}
        aria-label={`Open ${workspace.name}`}
        className="absolute inset-0 z-0 rounded-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83]"
      />

      <div className="pointer-events-none relative z-10 flex min-w-0 items-center gap-4">
        <span
          aria-hidden="true"
          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#EEE7F6] text-base font-bold text-[#6D4B83]"
        >
          {workspace.name.trim().slice(0, 1).toUpperCase() || "S"}
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-[#292333] group-hover:text-[#6D4B83]">
            {workspace.name}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#756B80]">
            <span>Owner: {workspace.ownerName}</span>
            <span className="inline-flex items-center gap-1">
              <Users size={12} aria-hidden="true" />
              {workspace.memberCount}{" "}
              {workspace.memberCount === 1 ? "member" : "members"}
            </span>
            <span className="inline-flex items-center gap-1" suppressHydrationWarning>
              <Calendar size={12} aria-hidden="true" />
              {formatCreatedLabel(workspace.createdAt)}
            </span>
            {activeLabel && (
              <span
                className="inline-flex items-center gap-1 font-medium text-[#6D4B83]"
                suppressHydrationWarning
              >
                <Clock size={12} aria-hidden="true" />
                {activeLabel}
              </span>
            )}
          </div>
          {error && (
            <p role="alert" className="pointer-events-auto mt-1.5 text-xs font-medium text-[#943449]">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="relative z-20 flex items-center gap-3 self-end sm:self-center">
        <span className="pointer-events-none rounded-full bg-[#EEE7F6] px-3 py-1 text-xs font-semibold capitalize text-[#6D4B83]">
          {workspace.role}
        </span>
        <span className="pointer-events-none inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D4B83]">
          Open
          <ArrowRight
            size={15}
            className="transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>

        <div ref={menuRef} className="relative">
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
            className="grid h-8 w-8 place-items-center rounded-xl border border-[#E8E0EF] bg-white text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6D4B83] disabled:opacity-50"
          >
            <MoreVertical className="h-4 w-4" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-10 z-30 w-56 overflow-hidden rounded-xl border border-[#E8E0EF] bg-white p-1.5 shadow-[0_16px_38px_-10px_rgba(41,35,51,0.24)]"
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
            </div>
          )}
        </div>
      </div>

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
    </li>
  );
}

export default function SharedWorkspacesClient({
  initialShared,
}: {
  initialShared: SharedWorkspaceItem[];
}) {
  const [shared, setShared] = useState<SharedWorkspaceItem[]>(initialShared);
  const [notice, setNotice] = useState("");

  function handleLeft(workspace: SharedWorkspaceItem) {
    setShared((prev) => prev.filter((item) => item.id !== workspace.id));
    setNotice(
      `Removed "${workspace.name}" from your workspace list. You can rejoin later using a valid invitation link.`
    );
    window.setTimeout(() => setNotice(""), 5500);
  }

  return (
    <>
      {notice && (
        <div
          role="status"
          className="cs-pop flex items-center justify-between gap-3 rounded-2xl border border-[#D7C9E4] bg-white px-4 py-3 text-sm font-medium text-[#492F5B] shadow-[0_8px_24px_-10px_rgba(109,75,131,0.22)]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6D4B83]" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setNotice("")}
            className="rounded-lg p-1 text-[#756B80] hover:bg-[#EEE7F6]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {shared.length === 0 ? (
        <section className="cs-card flex flex-col items-center px-6 py-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
            <Users size={25} aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-xl font-semibold text-[#292333]">
            No shared workspaces yet
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-[#756B80]">
            When someone shares a CoSpace invitation link with you and admits you
            to their room, it will show up right here.
          </p>
          <ButtonLink href="/join-room" variant="secondary" className="mt-6">
            <DoorOpen size={16} aria-hidden="true" />
            Paste an invite link
          </ButtonLink>
        </section>
      ) : (
        <ul className="space-y-3">
          {shared.map((workspace) => (
            <SharedWorkspaceRow
              key={workspace.id}
              workspace={workspace}
              onLeft={handleLeft}
            />
          ))}
        </ul>
      )}
    </>
  );
}
