"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Link2, Trash2 } from "lucide-react";
import {
  createInvitationLink,
  listInvitationLinks,
  revokeInvitationLink,
} from "@/frontend/services/invitations";

type CreatedInvite = {
  id: string;
  inviteUrl: string;
  maxUses: number;
  expiresAt: string;
};

type InvitationStatus = "active" | "expired" | "exhausted" | "revoked";

type InvitationItem = {
  id: string;
  createdAt: string;
  expiresAt: string;
  useCount: number;
  maxUses: number;
  revokedAt: string | null;
  status: InvitationStatus;
};

const STATUS_STYLES: Record<InvitationStatus, { label: string; className: string }> = {
  active: {
    label: "Active",
    className: "bg-[#EEE7F6] text-[#492F5B]",
  },
  expired: {
    label: "Expired",
    className: "bg-[#F5F0FA] text-[#756B80]",
  },
  exhausted: {
    label: "Exhausted",
    className: "bg-[#FFF8EB] text-[#7A4E0B]",
  },
  revoked: {
    label: "Revoked",
    className: "bg-[#FBF1F3] text-[#943449]",
  },
};

export default function InvitePanel({
  roomId,
  memberCount,
}: {
  roomId: string;
  memberCount: number;
}) {
  const [createdInvite, setCreatedInvite] = useState<CreatedInvite | null>(null);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const prevMemberCountRef = useRef(memberCount);

  const loadInvitations = useCallback(async () => {
    try {
      const res = await listInvitationLinks(roomId);
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setLoadError(data?.error ?? "Could not load invite links.");
        return;
      }
      setInvitations(Array.isArray(data?.invitations) ? data.invitations : []);
      setLoadError("");
    } catch {
      setLoadError("Network problem. Could not load invite links.");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadInvitations();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadInvitations]);

  // Removing someone revokes active links on the server; clear the copyable link
  // on screen and reload the authoritative list.
  useEffect(() => {
    const prev = prevMemberCountRef.current;
    prevMemberCountRef.current = memberCount;
    if (memberCount < prev) {
      const id = window.setTimeout(() => {
        setCreatedInvite(null);
        void loadInvitations();
      }, 0);
      return () => window.clearTimeout(id);
    }
  }, [memberCount, loadInvitations]);

  async function createLink() {
    setMessage(null);
    setCreating(true);
    try {
      const res = await createInvitationLink(roomId);
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setCreatedInvite(data);
        setMessage({ kind: "ok", text: "New invite link created. Copy it now — it is shown only once." });
        await loadInvitations();
      } else {
        setMessage({ kind: "err", text: data?.error ?? "Could not create the invite link." });
      }
    } catch {
      setMessage({ kind: "err", text: "Network problem. Please try again." });
    } finally {
      setCreating(false);
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage({ kind: "ok", text: "Link copied to clipboard." });
    } catch {
      setMessage({ kind: "err", text: "Could not copy. Select the link and copy it yourself." });
    }
  }

  async function revokeLink(id: string) {
    setMessage(null);
    setBusyId(id);
    try {
      const res = await revokeInvitationLink(roomId, id);
      if (res.ok) {
        if (createdInvite?.id === id) setCreatedInvite(null);
        setMessage({ kind: "ok", text: "Link revoked. It no longer works." });
        await loadInvitations();
      } else {
        const data = await res.json().catch(() => null);
        setMessage({ kind: "err", text: data?.error ?? "Could not revoke the invite link." });
      }
    } catch {
      setMessage({ kind: "err", text: "Network problem. Please try again." });
    } finally {
      setBusyId(null);
    }
  }

  const busy = creating || busyId !== null;

  return (
    <section className="rounded-2xl border border-[#E8E0EF] bg-white p-5 shadow-[0_1px_2px_rgba(41,35,51,0.03)]">
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
          <Link2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <h3 className="text-sm font-semibold text-[#292333]">Invite links</h3>
      </div>

      <p className="mb-4 mt-3 text-xs leading-5 text-[#756B80]">
        Each link lasts 7 days and lets up to 10 people ask to join. You approve each one. Raw links are shown only once when created.
      </p>

      {createdInvite && (
        <div className="mb-4 rounded-xl border border-[#D7C9E4] bg-[#F5F0FA] p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#5A3C6E]">
            New link (shown once)
          </p>
          <input
            readOnly
            aria-label="Invite link"
            value={createdInvite.inviteUrl}
            onFocus={(e) => e.target.select()}
            className="cs-input bg-white text-xs"
          />
          <p className="mt-2 text-xs text-[#756B80]">
            Works for {createdInvite.maxUses} people until{" "}
            {new Date(createdInvite.expiresAt).toLocaleDateString()}.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => copyLink(createdInvite.inviteUrl)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8E0EF] bg-white px-3 py-2 text-xs font-semibold text-[#292333] transition-colors hover:border-[#BDA6D3] hover:bg-[#EEE7F6]"
            >
              <Copy className="h-3.5 w-3.5 text-[#6D4B83]" aria-hidden="true" />
              Copy link
            </button>
            <button
              type="button"
              onClick={() => revokeLink(createdInvite.id)}
              disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#EAC4CD] bg-white px-3 py-2 text-xs font-semibold text-[#943449] transition-colors hover:bg-[#FBF1F3] disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Revoke
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={createLink}
        disabled={busy}
        className="w-full rounded-xl bg-[#6D4B83] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_2px_8px_-2px_rgba(109,75,131,0.45)] transition-colors hover:bg-[#5A3C6E] disabled:opacity-60"
      >
        {creating
          ? "Creating..."
          : invitations.length > 0 || createdInvite
            ? "Create another link"
            : "Create invite link"}
      </button>

      {message && (
        <p
          role={message.kind === "err" ? "alert" : "status"}
          className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${
            message.kind === "err"
              ? "border border-[#EAC4CD] bg-[#FBF1F3] text-[#943449]"
              : "bg-[#EEE7F6] text-[#5A3C6E]"
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-5 border-t border-[#E8E0EF] pt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#756B80]">
            All invitations ({invitations.length})
          </h4>
        </div>

        {loading && (
          <p className="py-3 text-xs text-[#756B80]">Loading invite links…</p>
        )}

        {!loading && loadError && (
          <p
            role="alert"
            className="rounded-xl border border-[#EAC4CD] bg-[#FBF1F3] px-3 py-2 text-xs font-medium text-[#943449]"
          >
            {loadError}
          </p>
        )}

        {!loading && !loadError && invitations.length === 0 && (
          <p className="rounded-xl border border-dashed border-[#D7C9E4] bg-[#FAF7FD] px-3 py-4 text-center text-xs text-[#756B80]">
            No invite links created yet.
          </p>
        )}

        {!loading && !loadError && invitations.length > 0 && (
          <ul className="space-y-2">
            {invitations.map((item) => {
              const style = STATUS_STYLES[item.status];
              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-[#E8E0EF] bg-[#FAF7FD]/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.className}`}
                    >
                      {style.label}
                    </span>
                    <span className="text-xs font-medium text-[#292333]">
                      {item.useCount}/{item.maxUses} uses
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-[11px] text-[#756B80]">
                    <p suppressHydrationWarning>
                      Created {new Date(item.createdAt).toLocaleString()}
                    </p>
                    <p suppressHydrationWarning>
                      {item.revokedAt
                        ? `Revoked ${new Date(item.revokedAt).toLocaleString()}`
                        : item.status === "expired"
                          ? `Expired ${new Date(item.expiresAt).toLocaleString()}`
                          : `Expires ${new Date(item.expiresAt).toLocaleString()}`}
                    </p>
                  </div>
                  {item.status === "active" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => revokeLink(item.id)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#EAC4CD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#943449] transition-colors hover:bg-[#FBF1F3] disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {busyId === item.id ? "Revoking..." : "Revoke"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
