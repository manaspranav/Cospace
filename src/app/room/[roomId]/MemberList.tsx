"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Member = { userId: string; name: string; role: string };

const small = "rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-800 hover:bg-[#F5F3ED] disabled:opacity-60";

export default function MemberList({
  roomId,
  members,
  access,
}: {
  roomId: string;
  members: Member[];
  // Only the owner is given this, so it also decides whether controls show.
  access?: { viewOnly: string[]; blocked: { userId: string; name: string }[] };
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function changeAccess(body: object, done: string) {
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/access`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setMessage(res.ok ? done : "Could not change access.");
      if (res.ok) router.refresh();
    } catch {
      setMessage("Network problem. Please try again.");
    }
    setBusy(false);
  }

  function block(member: Member) {
    if (!window.confirm(`Block ${member.name}? They will not be able to enter this room.`)) return;
    changeAccess({ action: "block", userId: member.userId }, `${member.name} was blocked.`);
  }

  async function remove(member: Member) {
    if (!window.confirm(`Remove ${member.name}? All invite links for this room will stop working.`)) {
      return;
    }
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/members/${encodeURIComponent(member.userId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setMessage(`${member.name} was removed.`);
        router.refresh(); // reload the list from the server
      } else {
        setMessage("Could not remove the member.");
      }
    } catch {
      setMessage("Network problem. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div className="mt-6 border-t border-slate-200 pt-6 text-left">
      <h2 className="text-sm font-medium text-slate-700">Members ({members.length})</h2>
      {access && (
        <div className="mt-2 flex gap-2">
          {[true, false].map((canEdit) => (
            <button
              key={String(canEdit)}
              type="button"
              disabled={busy}
              onClick={() => changeAccess({ action: "everyone", canEdit }, canEdit ? "Everyone can edit." : "Everyone is view only.")}
              className={small}
            >
              {canEdit ? "Everyone can edit" : "Everyone view only"}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-2 space-y-3">
        {members.map((member) => {
          const viewOnly = access?.viewOnly.includes(member.userId);
          return (
            <li key={member.userId} className="text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 break-words text-slate-900">{member.name}</span>
                {member.role === "owner" ? (
                  <span className="text-xs text-slate-500">Owner</span>
                ) : (
                  access && <span className="text-xs text-slate-500">{viewOnly ? "View only" : "Can edit"}</span>
                )}
              </div>
              {access && member.role !== "owner" && (
                <div className="mt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeAccess({ action: "member", userId: member.userId, canEdit: !!viewOnly }, `${member.name} ${viewOnly ? "can now edit." : "is now view only."}`)}
                    className={small}
                  >
                    {viewOnly ? "Allow editing" : "Make view only"}
                  </button>
                  <button type="button" disabled={busy} onClick={() => remove(member)} className={small}>Remove</button>
                  <button type="button" disabled={busy} onClick={() => block(member)} className={`${small} text-red-600`}>Block</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {access && access.blocked.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-medium text-slate-700">Blocked</h3>
          <ul className="mt-2 space-y-2">
            {access.blocked.map((user) => (
              <li key={user.userId} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 break-words text-slate-900">{user.name}</span>
                <button type="button" disabled={busy} onClick={() => changeAccess({ action: "unblock", userId: user.userId }, `${user.name} was unblocked. Send them an invite link to rejoin.`)} className={small}>
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {message && (
        <p role="status" className="mt-2 text-sm text-slate-600">
          {message}
        </p>
      )}
    </div>
  );
}