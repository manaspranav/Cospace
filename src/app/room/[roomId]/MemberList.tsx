"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Ban, Ellipsis, Eye, Pencil, UserMinus } from "lucide-react";
import ConfirmDialog from "@/frontend/components/ConfirmDialog";
import { readActionWarning } from "@/frontend/lib/pending-warning";
import { callRoomSubpath } from "@/frontend/services/rooms";

type Member = { userId: string; name: string; role: string };
type Question = { title: string; text: string; action: string; run: () => void };

const card =
  "rounded-2xl border border-[#E8E0EF] bg-white p-4 shadow-[0_1px_2px_rgba(41,35,51,0.03)]";
const item =
  "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[#292333] transition-colors hover:bg-[#EEE7F6] disabled:opacity-60";

export default function MemberList({
  roomId,
  members,
  access,
  sharing,
  userId,
}: {
  roomId: string;
  members: Member[];
  // Only the owner is given these two, so they also decide whether controls show.
  access?: { viewOnly: string[]; blocked: { userId: string; name: string }[] };
  sharing?: { newMembersCanEdit: boolean; emails: Record<string, string> };
  userId: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState("");
  const [question, setQuestion] = useState<Question | null>(null);

  async function send(path: string, init: RequestInit, done: string) {
    setMessage(null);
    setMenu("");
    setBusy(true);
    try {
      const res = await callRoomSubpath(roomId, path, init);
      if (res.ok) {
        const warning = await readActionWarning(res);
        setMessage(warning ? { kind: "warn", text: warning } : { kind: "ok", text: done });
        router.refresh();
      } else {
        setMessage({ kind: "err", text: "That change did not save. Please try again." });
      }
    } catch {
      setMessage({ kind: "err", text: "Network problem. Please try again." });
    }
    setBusy(false);
  }

  const change = (body: object, done: string) =>
    send(
      "access",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      done
    );

  // "Everyone" is only highlighted when all members and future joiners agree.
  const others = members.filter((m) => m.role !== "owner");
  const viewers = others.filter((m) => access?.viewOnly.includes(m.userId)).length;
  const joinEdit = sharing?.newMembersCanEdit ?? true;
  const everyone =
    joinEdit && viewers === 0
      ? true
      : !joinEdit && viewers === others.length
        ? false
        : null;

  function setEveryone(canEdit: boolean) {
    const run = () =>
      change(
        { action: "everyone", canEdit },
        canEdit ? "Everyone can edit." : "Everyone is view only."
      );
    if (everyone !== null || others.length === 0) return run();
    setQuestion({
      title: canEdit ? "Let everyone edit?" : "Make everyone view only?",
      text: "This replaces the access you set for individual members.",
      action: "Apply to everyone",
      run,
    });
  }

  return (
    <>
      {access && (
        <section className={card}>
          <h3 className="text-sm font-semibold text-[#292333]">Room access</h3>
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-[#EEE7F6] p-1">
            {[true, false].map((canEdit) => (
              <button
                key={String(canEdit)}
                type="button"
                disabled={busy}
                aria-pressed={everyone === canEdit}
                onClick={() => setEveryone(canEdit)}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-all ${
                  everyone === canEdit
                    ? "bg-white text-[#5A3C6E] shadow-[0_1px_3px_rgba(41,35,51,0.08)]"
                    : "text-[#756B80] hover:text-[#292333]"
                }`}
              >
                {canEdit ? (
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {canEdit ? "Everyone can edit" : "Everyone view only"}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-xs text-[#756B80]">
            {everyone === null && "Members have different access. "}
            People who join next can {joinEdit ? "edit" : "only view"}.
          </p>
        </section>
      )}

      <section className={card}>
        <h3 className="text-sm font-semibold text-[#292333]">
          Members ({members.length})
        </h3>
        <ul className="mt-2 divide-y divide-[#E8E0EF]">
          {members.map((member) => {
            const viewOnly = access?.viewOnly.includes(member.userId);
            const open = menu === member.userId;
            const email = sharing?.emails[member.userId];
            return (
              <li
                key={member.userId}
                className="py-3"
                onKeyDown={(e) => {
                  // Escape closes this menu first, not the whole panel.
                  if (e.key === "Escape" && open) {
                    e.preventDefault();
                    setMenu("");
                  }
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                      member.role === "owner"
                        ? "bg-[#EEE7F6] text-[#6D4B83]"
                        : "bg-[#F4ECFA] text-[#6D4B83]"
                    }`}
                  >
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#292333]">
                      {member.name}
                      {member.userId === userId && (
                        <span className="ml-1 text-xs font-normal text-[#756B80]">
                          (you)
                        </span>
                      )}
                    </p>
                    {email && (
                      <p className="truncate text-xs text-[#756B80]">{email}</p>
                    )}
                  </div>
                  {member.role === "owner" ? (
                    <span className="rounded-full bg-[#EEE7F6] px-2.5 py-0.5 text-xs font-semibold text-[#5A3C6E]">
                      Owner
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#EEE7F6] px-2.5 py-0.5 text-xs font-medium text-[#756B80]">
                      {access ? (viewOnly ? "View only" : "Can edit") : "Member"}
                    </span>
                  )}
                  {access && member.role !== "owner" && (
                    <button
                      type="button"
                      aria-label={`Options for ${member.name}`}
                      aria-expanded={open}
                      onClick={() => setMenu(open ? "" : member.userId)}
                      className="rounded-lg p-1.5 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
                    >
                      <Ellipsis className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {open && (
                  <div className="ml-12 mt-2 rounded-xl border border-[#E8E0EF] bg-white p-1.5 shadow-[0_8px_24px_-8px_rgba(41,35,51,0.14)]">
                    <button
                      type="button"
                      disabled={busy}
                      className={item}
                      onClick={() =>
                        change(
                          { action: "member", userId: member.userId, canEdit: !!viewOnly },
                          `${member.name} ${viewOnly ? "can now edit." : "is now view only."}`
                        )
                      }
                    >
                      {viewOnly ? (
                        <Pencil className="h-4 w-4 text-[#6D4B83]" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4 text-[#756B80]" aria-hidden="true" />
                      )}
                      {viewOnly ? "Allow editing" : "Make view only"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className={item}
                      onClick={() =>
                        setQuestion({
                          title: `Remove ${member.name}?`,
                          text: "They lose access, and all invite links for this room stop working.",
                          action: "Remove",
                          run: () =>
                            send(
                              `members/${encodeURIComponent(member.userId)}`,
                              { method: "DELETE" },
                              `${member.name} was removed.`
                            ),
                        })
                      }
                    >
                      <UserMinus className="h-4 w-4 text-[#756B80]" aria-hidden="true" />
                      Remove
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className={`${item} text-[#943449] hover:bg-[#FBF1F3]`}
                      onClick={() =>
                        setQuestion({
                          title: `Block ${member.name}?`,
                          text: "They are removed and cannot rejoin until you unblock them.",
                          action: "Block",
                          run: () =>
                            change(
                              { action: "block", userId: member.userId },
                              `${member.name} was blocked.`
                            ),
                        })
                      }
                    >
                      <Ban className="h-4 w-4" aria-hidden="true" />
                      Block
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {message && (
          <p
            role={message.kind === "ok" ? "status" : "alert"}
            className={`mt-2 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
              message.kind === "warn"
                ? "border border-[#E7C996] bg-[#FFF8EB] text-[#7A4E0B]"
                : message.kind === "err"
                  ? "border border-[#EAC4CD] bg-[#FBF1F3] text-[#943449]"
                  : "bg-[#EEE7F6] text-[#5A3C6E]"
            }`}
          >
            {message.kind === "warn" && (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{message.text}</span>
          </p>
        )}
      </section>

      {access && access.blocked.length > 0 && (
        <section className={card}>
          <h3 className="text-sm font-semibold text-[#292333]">Blocked</h3>
          <ul className="mt-2 space-y-2">
            {access.blocked.map((user) => (
              <li
                key={user.userId}
                className="flex items-center justify-between gap-3 text-sm text-[#292333]"
              >
                <span className="min-w-0 truncate">{user.name}</span>
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-xl border border-[#E8E0EF] bg-white px-3 py-1 text-xs font-medium text-[#292333] transition-colors hover:border-[#BDA6D3] hover:bg-[#EEE7F6]"
                  onClick={() =>
                    change(
                      { action: "unblock", userId: user.userId },
                      `${user.name} was unblocked. Send them an invite link to rejoin.`
                    )
                  }
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {question && (
        <ConfirmDialog
          {...question}
          onCancel={() => setQuestion(null)}
          onConfirm={() => {
            setQuestion(null);
            question.run();
          }}
        />
      )}
    </>
  );
}
