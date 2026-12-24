"use client";

import { useState } from "react";

type Invite = { id: string; inviteUrl: string; maxUses: number; expiresAt: string };

export default function InvitePanel({ roomId, memberCount }: { roomId: string; memberCount: number }) {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(memberCount);

  // Removing someone revokes the links, so clear the one on screen.
  if (count !== memberCount) {
    setCount(memberCount);
    if (memberCount < count) setInvite(null);
  }

  async function createLink() {
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/invitations`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setInvite(data);
      } else {
        setMessage(data.error ?? "Could not create the invite link.");
      }
    } catch {
      setMessage("Network problem. Please try again.");
    }
    setBusy(false);
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied.");
    } catch {
      setMessage("Could not copy. Select the link and copy it yourself.");
    }
  }

  async function revokeLink(id: string) {
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/invitations/${id}`, { method: "DELETE" });
      if (res.ok) {
        setInvite(null);
        setMessage("Link revoked. It no longer works.");
      } else {
        setMessage("Could not revoke the invite link.");
      }
    } catch {
      setMessage("Network problem. Please try again.");
    }
    setBusy(false);
  }

  const secondary =
    "flex-1 rounded-lg border border-[#e4e1d8] px-4 py-2 text-sm font-medium hover:bg-[#F5F3ED] disabled:opacity-60";

  return (
    <section className="rounded-xl border border-[#e4e1d8] bg-white p-4">
      <h3 className="text-sm font-semibold">Invite link</h3>
      <p className="mb-3 mt-1 text-xs text-slate-600">A link lasts 7 days and lets up to 10 people ask to join. You approve each one. Copy it now: it is shown only once.</p>
      {invite && (
        <div className="mb-3">
          <input
            readOnly
            aria-label="Invite link"
            value={invite.inviteUrl}
            onFocus={(e) => e.target.select()}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
          <p className="mt-2 text-xs text-slate-500">
            Works for {invite.maxUses} people until{" "}
            {new Date(invite.expiresAt).toLocaleDateString()}.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => copyLink(invite.inviteUrl)} className={secondary}>
              Copy link
            </button>
            <button
              type="button"
              onClick={() => revokeLink(invite.id)}
              disabled={busy}
              className={secondary}
            >
              Revoke link
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={createLink}
        disabled={busy}
        className="rounded-lg bg-[#3D8277] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#326b62] disabled:opacity-60"
      >
        {invite ? "Create another link" : "Create invite link"}
      </button>

      {message && (
        <p role="status" className="mt-3 text-sm text-slate-600">
          {message}
        </p>
      )}
    </section>
  );
}