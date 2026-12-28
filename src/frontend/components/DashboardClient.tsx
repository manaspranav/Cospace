"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  DoorOpen,
  FolderKanban,
  LayoutGrid,
  MessageSquare,
  Plus,
  Users,
  X,
} from "lucide-react";
import ButtonLink from "@/frontend/components/ButtonLink";
import WorkspaceCard, { type WorkspaceCardData } from "@/frontend/components/WorkspaceCard";
import { consumePendingWarning } from "@/frontend/lib/pending-warning";

export default function DashboardClient({
  firstName,
  initialWorkspaces,
  initialArchivedCount,
}: {
  firstName?: string;
  initialWorkspaces: WorkspaceCardData[];
  initialArchivedCount: number;
}) {
  const [workspaces, setWorkspaces] =
    useState<WorkspaceCardData[]>(initialWorkspaces);
  const [archivedCount, setArchivedCount] = useState(initialArchivedCount);
  const [notice, setNotice] = useState<{ kind: "ok" | "warn"; text: string } | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const pending = consumePendingWarning();
      if (pending) setNotice({ kind: "warn", text: pending });
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  function handleRemoved(id: string, reason: "archived" | "deleted" | "left", warning?: string) {
    const target = workspaces.find((w) => w.id === id);
    setWorkspaces((prev) => prev.filter((w) => w.id !== id));
    if (reason === "archived") {
      setArchivedCount((c) => c + 1);
    }
    if (warning) {
      setNotice({ kind: "warn", text: warning });
      return;
    }
    if (reason === "archived") {
      setNotice({ kind: "ok", text: `"${target?.name ?? "Workspace"}" moved to Archives.` });
    } else if (reason === "left") {
      setNotice({
        kind: "ok",
        text: `Removed "${target?.name ?? "Workspace"}" from your workspace list. You can rejoin later using a valid invitation link.`,
      });
    } else {
      setNotice({ kind: "ok", text: `"${target?.name ?? "Workspace"}" was permanently deleted.` });
    }
    window.setTimeout(() => setNotice(null), 5000);
  }

  const owned = workspaces.filter((w) => w.role === "owner");
  const shared = workspaces.filter((w) => w.role !== "owner");
  const recent = workspaces.slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8">
      {notice && (
        <div
          role={notice.kind === "warn" ? "alert" : "status"}
          className={`cs-pop flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-[0_8px_24px_-10px_rgba(109,75,131,0.22)] ${
            notice.kind === "warn"
              ? "border-[#E7C996] bg-[#FFF8EB] text-[#7A4E0B]"
              : "border-[#D7C9E4] bg-white text-[#492F5B]"
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.kind === "warn" ? (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6D4B83]" aria-hidden="true" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setNotice(null)}
            className="rounded-lg p-1 text-[#756B80] hover:bg-[#EEE7F6]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Welcome banner */}
      <section
        className="relative overflow-hidden rounded-3xl border border-[#E8E0EF] px-6 py-8 shadow-[0_12px_34px_-16px_rgba(109,75,131,0.22)] sm:px-9 sm:py-10"
        style={{
          background:
            "linear-gradient(120deg, #FFFFFF 0%, #F4ECFA 48%, #E6D8F2 100%)",
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 600 220"
          fill="none"
          preserveAspectRatio="xMaxYMid slice"
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 opacity-60"
        >
          <path
            d="M80 220 C 200 100, 360 150, 520 30 C 565 -2, 595 -10, 620 -8 L 620 230 Z"
            fill="#BDA6D3"
            fillOpacity="0.24"
          />
          <path
            d="M180 230 C 310 120, 440 165, 620 65"
            stroke="#6D4B83"
            strokeOpacity="0.2"
            strokeWidth="1.6"
          />
        </svg>

        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
              Dashboard
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#292333] sm:text-4xl">
              {firstName ? `Welcome back, ${firstName}` : "My workspaces"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#756B80]">
              Ready to turn your ideas into something meaningful? Jump back into a
              recent whiteboard or start a new room.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ButtonLink href="/create-room" size="md">
              <Plus size={16} aria-hidden="true" />
              Create Room
            </ButtonLink>
            <ButtonLink href="/join-room" variant="secondary" size="md">
              <DoorOpen size={16} aria-hidden="true" />
              Join Room
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Real summary metrics */}
      <section
        aria-label="Workspace overview"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Link
          href="/workspaces/my"
          className="cs-card-interactive flex items-center gap-4 p-5"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
            <FolderKanban size={20} aria-hidden="true" />
          </span>
          <div>
            <p className="text-2xl font-bold tracking-tight text-[#292333]">
              {owned.length}
            </p>
            <p className="text-xs font-medium text-[#756B80]">My Workspaces</p>
          </div>
        </Link>

        <Link
          href="/workspaces/shared"
          className="cs-card-interactive flex items-center gap-4 p-5"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#F4ECFA] text-[#835E9B]">
            <Users size={20} aria-hidden="true" />
          </span>
          <div>
            <p className="text-2xl font-bold tracking-tight text-[#292333]">
              {shared.length}
            </p>
            <p className="text-xs font-medium text-[#756B80]">Shared With Me</p>
          </div>
        </Link>

        <Link
          href="/workspaces/my"
          className="cs-card-interactive flex items-center gap-4 p-5"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
            <LayoutGrid size={20} aria-hidden="true" />
          </span>
          <div>
            <p className="text-2xl font-bold tracking-tight text-[#292333]">
              {workspaces.length}
            </p>
            <p className="text-xs font-medium text-[#756B80]">Active Rooms</p>
          </div>
        </Link>

        <Link
          href="/workspaces/archives"
          className="cs-card-interactive flex items-center gap-4 p-5"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#F5F0FA] text-[#756B80]">
            <Archive size={20} aria-hidden="true" />
          </span>
          <div>
            <p className="text-2xl font-bold tracking-tight text-[#292333]">
              {archivedCount}
            </p>
            <p className="text-xs font-medium text-[#756B80]">Archives</p>
          </div>
        </Link>
      </section>

      {/* Empty state or populated dashboard sections */}
      {workspaces.length === 0 ? (
        <section className="cs-card flex flex-col items-center px-6 py-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
            <LayoutGrid size={26} aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-xl font-semibold text-[#292333]">
            Your workspace hub is empty
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-[#756B80]">
            You are not in any workspace yet. Create a room to start sketching on
            your first shared board, or join a team with an invitation link.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/create-room">
              <Plus size={16} aria-hidden="true" />
              Create a Room
            </ButtonLink>
            <ButtonLink href="/join-room" variant="secondary">
              <DoorOpen size={16} aria-hidden="true" />
              Join a Room
            </ButtonLink>
          </div>
        </section>
      ) : (
        <div className="space-y-9">
          {/* Recent Workspaces */}
          <section>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#292333]">
                  Recent Workspaces
                </h2>
                <p className="text-xs text-[#756B80]">
                  Click any card to open its whiteboard, or use the menu to archive or delete.
                </p>
              </div>
              <Link
                href="/workspaces/my"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#6D4B83] hover:text-[#492F5B]"
              >
                View all
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((workspace) => (
                <WorkspaceCard
                  key={workspace.id}
                  workspace={workspace}
                  onRemoved={handleRemoved}
                />
              ))}
            </div>
          </section>

          {/* Two-column summary */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="cs-card p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#292333]">
                    My Workspaces
                  </h2>
                  <p className="text-xs text-[#756B80]">
                    Rooms you created and manage
                  </p>
                </div>
                <Link
                  href="/workspaces/my"
                  className="text-xs font-semibold text-[#6D4B83] hover:text-[#492F5B]"
                >
                  Manage ({owned.length})
                </Link>
              </div>

              {owned.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#D7C9E4] bg-[#FAF7FD] px-4 py-6 text-center text-sm text-[#756B80]">
                  No owned rooms yet.{" "}
                  <Link
                    href="/create-room"
                    className="font-semibold text-[#6D4B83] underline"
                  >
                    Create one
                  </Link>
                </p>
              ) : (
                <ul className="divide-y divide-[#E8E0EF]">
                  {owned.slice(0, 5).map((workspace) => (
                    <li key={workspace.id}>
                      <Link
                        href={`/room/${workspace.id}`}
                        className="flex items-center justify-between gap-3 py-3 transition-colors hover:text-[#6D4B83]"
                      >
                        <span className="min-w-0 truncate text-sm font-medium text-[#292333]">
                          {workspace.name}
                        </span>
                        <ArrowRight
                          size={15}
                          className="shrink-0 text-[#756B80]"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="cs-card p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#292333]">
                    Shared With Me
                  </h2>
                  <p className="text-xs text-[#756B80]">
                    Collaborative rooms teammates invited you to
                  </p>
                </div>
                <Link
                  href="/workspaces/shared"
                  className="text-xs font-semibold text-[#6D4B83] hover:text-[#492F5B]"
                >
                  See all ({shared.length})
                </Link>
              </div>

              {shared.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#D7C9E4] bg-[#FAF7FD] px-4 py-6 text-center text-sm text-[#756B80]">
                  Nothing shared with you yet.{" "}
                  <Link
                    href="/join-room"
                    className="font-semibold text-[#6D4B83] underline"
                  >
                    Join with a link
                  </Link>
                </p>
              ) : (
                <ul className="divide-y divide-[#E8E0EF]">
                  {shared.slice(0, 5).map((workspace) => (
                    <li key={workspace.id}>
                      <Link
                        href={`/room/${workspace.id}`}
                        className="flex items-center justify-between gap-3 py-3 transition-colors hover:text-[#6D4B83]"
                      >
                        <span className="min-w-0 truncate text-sm font-medium text-[#292333]">
                          {workspace.name}
                        </span>
                        <span className="rounded-full bg-[#EEE7F6] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#6D4B83]">
                          {workspace.role}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Quick actions strip */}
          <section className="grid gap-3 sm:grid-cols-3">
            <Link
              href="/messages"
              className="flex items-center gap-3 rounded-2xl border border-[#E8E0EF] bg-white px-5 py-4 transition-colors hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
                <MessageSquare size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#292333]">Messages</p>
                <p className="text-xs text-[#756B80]">Team &amp; private chats</p>
              </div>
            </Link>
            <Link
              href="/workspaces/my"
              className="flex items-center gap-3 rounded-2xl border border-[#E8E0EF] bg-white px-5 py-4 transition-colors hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
                <FolderKanban size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#292333]">
                  My Workspaces
                </p>
                <p className="text-xs text-[#756B80]">Search, filter &amp; sort</p>
              </div>
            </Link>
            <Link
              href="/workspaces/archives"
              className="flex items-center gap-3 rounded-2xl border border-[#E8E0EF] bg-white px-5 py-4 transition-colors hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
                <Archive size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#292333]">Archives</p>
                <p className="text-xs text-[#756B80]">
                  {archivedCount} archived {archivedCount === 1 ? "room" : "rooms"}
                </p>
              </div>
            </Link>
          </section>
        </div>
      )}
    </div>
  );
}
