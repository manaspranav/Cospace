"use client";

import { useState } from "react";
import { Copy, Link2, Trash2 } from "lucide-react";
import {
  createInvitationLink,
  revokeInvitationLink,
} from "@/frontend/services/invitations";

type Invite = { id: string; inviteUrl: string; maxUses: number; expiresAt: string };

export default function InvitePanel({
  roomId,
  memberCount,
}: {
  roomId: string;
  memberCount: number;
}) {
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
      const res = await createInvitationLink(roomId);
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
      setMessage("Link copied to clipboard.");
    } catch {
      setMessage("Could not copy. Select the link and copy it yourself.");
    }
  }

  async function revokeLink(id: string) {
    setMessage("");
    setBusy(true);
    try {
      const res = await revokeInvitationLink(roomId, id);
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

  return (
    <section className="rounded-2xl border border-[#E8E0EF] bg-white p-5 shadow-[0_1px_2px_rgba(41,35,51,0.03)]">
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
          <Link2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <h3 className="text-sm font-semibold text-[#292333]">Invite link</h3>
      </div>

      <p className="mb-4 mt-3 text-xs leading-5 text-[#756B80]">
        A link lasts 7 days and lets up to 10 people ask to join. You approve each one. Copy it now: it is shown only once.
      </p>

      {invite && (
        <div className="mb-4 rounded-xl border border-[#E8E0EF] bg-[#F5F0FA] p-3">
          <input
            readOnly
            aria-label="Invite link"
            value={invite.inviteUrl}
            onFocus={(e) => e.target.select()}
            className="cs-input bg-white text-xs"
          />
          <p className="mt-2 text-xs text-[#756B80]">
            Works for {invite.maxUses} people until{" "}
            {new Date(invite.expiresAt).toLocaleDateString()}.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => copyLink(invite.inviteUrl)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8E0EF] bg-white px-3 py-2 text-xs font-semibold text-[#292333] transition-colors hover:border-[#BDA6D3] hover:bg-[#EEE7F6]"
            >
              <Copy className="h-3.5 w-3.5 text-[#6D4B83]" aria-hidden="true" />
              Copy link
            </button>
            <button
              type="button"
              onClick={() => revokeLink(invite.id)}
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
        {invite ? "Create another link" : "Create invite link"}
      </button>

      {message && (
        <p role="status" className="mt-3 rounded-xl bg-[#EEE7F6] px-3 py-2 text-xs font-medium text-[#5A3C6E]">
          {message}
        </p>
      )}
    </section>
  );
}
