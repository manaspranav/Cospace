"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Member = { userId: string; name: string; role: string };

export default function MemberList({
  roomId,
  members,
  canRemove,
}: {
  roomId: string;
  members: Member[];
  canRemove: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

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
      <ul className="mt-2 space-y-2">
        {members.map((member) => (
          <li key={member.userId} className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 break-words text-slate-900">{member.name}</span>
            {member.role === "owner" ? (
              <span className="text-xs text-slate-500">Owner</span>
            ) : (
              canRemove && (
                <button
                  type="button"
                  onClick={() => remove(member)}
                  disabled={busy}
                  className="text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-60"
                >
                  Remove
                </button>
              )
            )}
          </li>
        ))}
      </ul>
      {message && (
        <p role="status" className="mt-2 text-sm text-slate-600">
          {message}
        </p>
      )}
    </div>
  );
}