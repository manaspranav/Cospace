"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Archive, CheckCircle2, FolderKanban, Plus, Search, X } from "lucide-react";
import ButtonLink from "@/frontend/components/ButtonLink";
import WorkspaceCard, { type WorkspaceCardData } from "@/frontend/components/WorkspaceCard";

export default function MyWorkspacesClient({
  active: initialActive,
  archivedCount: initialArchivedCount,
}: {
  active: WorkspaceCardData[];
  archivedCount: number;
}) {
  const [active, setActive] = useState<WorkspaceCardData[]>(initialActive);
  const [archivedCount, setArchivedCount] = useState(initialArchivedCount);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "owner" | "member">("all");
  const [sort, setSort] = useState<"active" | "newest" | "oldest" | "name">("newest");
  const [notice, setNotice] = useState<{ kind: "ok" | "warn"; text: string } | null>(null);

  function handleRemoved(id: string, reason: "archived" | "deleted" | "left", warning?: string) {
    const target = active.find((w) => w.id === id);
    setActive((prev) => prev.filter((w) => w.id !== id));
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = active.filter((w) => {
      if (roleFilter === "owner" && w.role !== "owner") return false;
      if (roleFilter === "member" && w.role === "owner") return false;
      return !q || w.name.toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
      if (sort === "active") {
        const aTime = a.lastActiveAt ?? a.updatedAt ?? "";
        const bTime = b.lastActiveAt ?? b.updatedAt ?? "";
        if (aTime && bTime) return bTime.localeCompare(aTime);
        if (aTime) return -1;
        if (bTime) return 1;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [active, query, roleFilter, sort]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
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

      {/* Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
            Workspace Gallery
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#292333]">
            My Workspaces
          </h1>
          <p className="mt-1 text-sm text-[#756B80]">
            All active rooms you created and joined. Click any card to open it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/workspaces/archives"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E0EF] bg-white px-4 py-2 text-sm font-medium text-[#292333] transition-colors hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
          >
            <Archive size={15} className="text-[#6D4B83]" aria-hidden="true" />
            Archives ({archivedCount})
          </Link>
          <ButtonLink href="/create-room">
            <Plus size={16} aria-hidden="true" />
            Create Room
          </ButtonLink>
        </div>
      </header>

      {/* Filter / Search / Sort toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E8E0EF] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-xl bg-[#F5F0FA] p-1">
          {(
            [
              ["all", `All (${active.length})`],
              ["owner", `Owned (${active.filter((w) => w.role === "owner").length})`],
              ["member", `Joined (${active.filter((w) => w.role !== "owner").length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRoleFilter(key)}
              aria-pressed={roleFilter === key}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                roleFilter === key
                  ? "bg-white text-[#492F5B] shadow-[0_1px_3px_rgba(41,35,51,0.08)]"
                  : "text-[#756B80] hover:text-[#292333]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-1 flex-col gap-2.5 sm:max-w-md sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#756B80]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search workspaces..."
              aria-label="Search workspaces"
              className="cs-input py-2 pl-9"
            />
          </div>

          <select
            aria-label="Sort workspaces"
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as "active" | "newest" | "oldest" | "name")
            }
            className="cs-input w-full py-2 sm:w-40"
          >
            <option value="newest">Newest created</option>
            <option value="active">Last active</option>
            <option value="oldest">Oldest created</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Active Workspace Cards */}
      {filtered.length === 0 ? (
        <div className="cs-card flex flex-col items-center px-6 py-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
            <FolderKanban size={24} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-[#292333]">
            {query ? "No matching workspaces" : "No workspaces here yet"}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-[#756B80]">
            {query
              ? "Try a different keyword or clear your search filter."
              : "Create a new room or join an existing workspace to get started."}
          </p>
          {!query && (
            <ButtonLink href="/create-room" className="mt-6">
              <Plus size={16} aria-hidden="true" />
              Create Room
            </ButtonLink>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((workspace) => (
            <WorkspaceCard
              key={workspace.id}
              workspace={workspace}
              coverHeight="h-28"
              ctaLabel="Open Workspace"
              onRemoved={handleRemoved}
            />
          ))}
        </div>
      )}
    </div>
  );
}
