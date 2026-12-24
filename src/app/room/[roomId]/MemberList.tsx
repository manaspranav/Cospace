"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Ellipsis, Eye, Pencil, UserMinus } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";

type Member = { userId: string; name: string; role: string };
type Question = { title: string; text: string; action: string; run: () => void };

const card = "rounded-xl border border-[#e4e1d8] bg-white p-4";
const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[#F5F3ED] disabled:opacity-60";

export default function MemberList({ roomId, members, access, sharing, userId }: {
  roomId: string;
  members: Member[];
  // Only the owner is given these two, so they also decide whether controls show.
  access?: { viewOnly: string[]; blocked: { userId: string; name: string }[] };
  sharing?: { newMembersCanEdit: boolean; emails: Record<string, string> };
  userId: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState("");
  const [question, setQuestion] = useState<Question | null>(null);

  async function send(path: string, init: RequestInit, done: string) {
    setMessage("");
    setMenu("");
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/${path}`, init);
      setMessage(res.ok ? done : "That change did not save. Please try again.");
      if (res.ok) router.refresh();
    } catch {
      setMessage("Network problem. Please try again.");
    }
    setBusy(false);
  }

  const change = (body: object, done: string) =>
    send("access", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, done);

  // "Everyone" is only highlighted when all members and future joiners agree.
  const others = members.filter((m) => m.role !== "owner");
  const viewers = others.filter((m) => access?.viewOnly.includes(m.userId)).length;
  const joinEdit = sharing?.newMembersCanEdit ?? true;
  const everyone = joinEdit && viewers === 0 ? true : !joinEdit && viewers === others.length ? false : null;

  function setEveryone(canEdit: boolean) {
    const run = () => change({ action: "everyone", canEdit }, canEdit ? "Everyone can edit." : "Everyone is view only.");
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
          <h3 className="text-sm font-semibold">Room access</h3>
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-[#F5F3ED] p-1">
            {[true, false].map((canEdit) => (
              <button key={String(canEdit)} type="button" disabled={busy} aria-pressed={everyone === canEdit} onClick={() => setEveryone(canEdit)}
                className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium ${everyone === canEdit ? "bg-[#DDEBE5] text-[#2c6158] shadow-sm" : "text-slate-600 hover:bg-white"}`}>
                {canEdit ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {canEdit ? "Everyone can edit" : "Everyone view only"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {everyone === null && "Members have different access. "}
            People who join next can {joinEdit ? "edit" : "only view"}.
          </p>
        </section>
      )}

      <section className={card}>
        <h3 className="text-sm font-semibold">Members ({members.length})</h3>
        <ul className="mt-2 divide-y divide-[#eeebe3]">
          {members.map((member) => {
            const viewOnly = access?.viewOnly.includes(member.userId);
            const open = menu === member.userId;
            const email = sharing?.emails[member.userId];
            return (
              <li key={member.userId} className="py-3" onKeyDown={(e) => {
                // Escape closes this menu first, not the whole panel.
                if (e.key === "Escape" && open) {
                  e.preventDefault();
                  setMenu("");
                }
              }}>
                <div className="flex items-center gap-3">
                  <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#DDEBE5] text-sm font-semibold text-[#2c6158]">
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{member.name}{member.userId === userId && " (you)"}</p>
                    {email && <p className="truncate text-xs text-slate-500">{email}</p>}
                  </div>
                  {member.role === "owner" ? (
                    <span className="rounded-md bg-[#202A2E] px-2 py-1 text-xs font-medium text-white">Owner</span>
                  ) : (
                    <span className="rounded-md bg-[#F5F3ED] px-2 py-1 text-xs font-medium">
                      {access ? (viewOnly ? "View only" : "Can edit") : "Member"}
                    </span>
                  )}
                  {access && member.role !== "owner" && (
                    <button type="button" aria-label={`Options for ${member.name}`} aria-expanded={open} onClick={() => setMenu(open ? "" : member.userId)} className="rounded-lg p-1.5 hover:bg-[#F5F3ED]">
                      <Ellipsis className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {open && (
                  <div className="ml-12 mt-2 rounded-xl border border-[#e4e1d8] p-1 shadow-sm">
                    <button type="button" disabled={busy} className={item}
                      onClick={() => change({ action: "member", userId: member.userId, canEdit: !!viewOnly }, `${member.name} ${viewOnly ? "can now edit." : "is now view only."}`)}>
                      {viewOnly ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      {viewOnly ? "Allow editing" : "Make view only"}
                    </button>
                    <button type="button" disabled={busy} className={item}
                      onClick={() => setQuestion({
                        title: `Remove ${member.name}?`,
                        text: "They lose access, and all invite links for this room stop working.",
                        action: "Remove",
                        run: () => send(`members/${encodeURIComponent(member.userId)}`, { method: "DELETE" }, `${member.name} was removed.`),
                      })}>
                      <UserMinus className="h-4 w-4" /> Remove
                    </button>
                    <button type="button" disabled={busy} className={`${item} text-[#a8482f]`}
                      onClick={() => setQuestion({
                        title: `Block ${member.name}?`,
                        text: "They are removed and cannot rejoin until you unblock them.",
                        action: "Block",
                        run: () => change({ action: "block", userId: member.userId }, `${member.name} was blocked.`),
                      })}>
                      <Ban className="h-4 w-4" /> Block
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {message && <p role="status" className="mt-2 text-xs text-slate-600">{message}</p>}
      </section>

      {access && access.blocked.length > 0 && (
        <section className={card}>
          <h3 className="text-sm font-semibold">Blocked</h3>
          <ul className="mt-2 space-y-2">
            {access.blocked.map((user) => (
              <li key={user.userId} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{user.name}</span>
                <button type="button" disabled={busy} className="rounded-lg border border-[#e4e1d8] px-3 py-1 text-xs font-medium hover:bg-[#F5F3ED]"
                  onClick={() => change({ action: "unblock", userId: user.userId }, `${user.name} was unblocked. Send them an invite link to rejoin.`)}>
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {question && (
        <ConfirmDialog {...question} onCancel={() => setQuestion(null)} onConfirm={() => {
          setQuestion(null);
          question.run();
        }} />
      )}
    </>
  );
}
