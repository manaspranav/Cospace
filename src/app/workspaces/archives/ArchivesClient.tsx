"use client";

import { useState } from "react";
import { AlertTriangle, Archive, ArrowLeft, CheckCircle2, X } from "lucide-react";
import ButtonLink from "@/frontend/components/ButtonLink";
import ArchivedWorkspaceCard, {
  type ArchivedCardData,
} from "@/frontend/components/ArchivedWorkspaceCard";

export default function ArchivesClient({
  initialOwned,
  sharedArchived,
}: {
  initialOwned: ArchivedCardData[];
  sharedArchived: ArchivedCardData[];
}) {
  const [owned, setOwned] = useState<ArchivedCardData[]>(initialOwned);
  const [notice, setNotice] = useState<{ kind: "ok" | "warn"; text: string } | null>(null);

  function handleRemoved(id: string, reason: "restored" | "deleted", warning?: string) {
    const target = owned.find((w) => w.id === id);
    setOwned((prev) => prev.filter((w) => w.id !== id));
    if (warning) {
      setNotice({ kind: "warn", text: warning });
      return;
    }
    setNotice({
      kind: "ok",
      text:
        reason === "restored"
          ? `"${target?.name ?? "Workspace"}" restored to active workspaces.`
          : `"${target?.name ?? "Workspace"}" was permanently deleted.`,
    });
    window.setTimeout(() => setNotice(null), 5000);
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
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

      <header className="flex flex-col justify-between gap-4 border-b border-[#E8E0EF] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
            Workspace Archive
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#292333]">
            Archives
          </h1>
          <p className="mt-1 text-sm text-[#756B80]">
            Archived workspaces are paused with all saved data intact. Restore
            any room you own, or delete it permanently.
          </p>
        </div>
        <ButtonLink href="/workspaces/my" variant="secondary">
          <ArrowLeft size={16} aria-hidden="true" />
          My Workspaces
        </ButtonLink>
      </header>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#292333]">
            Archived by you ({owned.length})
          </h2>
        </div>

        {owned.length === 0 ? (
          <div className="cs-card flex flex-col items-center px-6 py-14 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
              <Archive className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-lg font-semibold text-[#292333]">
              No archived workspaces
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-[#756B80]">
              When you archive a workspace you own, it moves here so you can
              restore it later or delete it permanently.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {owned.map((workspace) => (
              <ArchivedWorkspaceCard
                key={workspace.id}
                canManage
                workspace={workspace}
                onRemoved={handleRemoved}
              />
            ))}
          </ul>
        )}
      </section>

      {sharedArchived.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#292333]">
              Shared rooms archived by their owner ({sharedArchived.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#756B80]">
              These rooms are temporarily closed and not accepting new members.
              Their saved data remains preserved until the owner restores them.
            </p>
          </div>
          <ul className="space-y-3">
            {sharedArchived.map((workspace) => (
              <ArchivedWorkspaceCard
                key={workspace.id}
                canManage={false}
                workspace={workspace}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
