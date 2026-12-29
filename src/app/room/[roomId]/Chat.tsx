"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageSquare, Paperclip, Send, Smile, Users, X } from "lucide-react";
import {
  chatAttachmentUrl,
  fetchChatThread,
  markChatThreadRead,
  sendChatMessage,
  uploadChatAttachment,
} from "@/frontend/services/chat";
import EmojiPicker from "./EmojiPicker";

type Message = {
  id: number;
  senderId: string;
  name: string;
  body: string;
  at: string;
  fileName: string | null;
  image: boolean;
  isOwner?: boolean;
};
type Summary = {
  key: string;
  peer: string | null;
  name: string;
  isOwner?: boolean;
  lastId: number;
  preview: string;
  lastSender: string;
  at: string | null;
  unread: number;
};
type Data = { messages: Message[]; userId: string; chats: Summary[] };

const time = (at: string) =>
  new Date(at).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export default function Chat({
  roomId,
  roomName,
}: {
  roomId: string;
  roomName?: string;
}) {
  const [data, setData] = useState<Data | null>(null);
  const [view, setView] = useState<"closed" | "list" | "chat">("closed");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [popup, setPopup] = useState<Summary | null>(null);
  const [peer, setPeer] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const attach = useRef<HTMLInputElement>(null);
  const seen = useRef<number | null>(null); // newest message already noticed
  const open = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    const res = await fetchChatThread(roomId, peer).catch(() => null);
    if (!res?.ok) return;
    const next: Data = await res.json();
    // Announce only what arrives after the page opened, and only while closed.
    const newest = next.chats.reduce((a, b) => (b.lastId > a.lastId ? b : a));
    if (
      seen.current !== null &&
      newest.lastId > seen.current &&
      newest.lastSender !== next.userId &&
      !open.current
    ) {
      setPopup(newest);
    }
    seen.current = newest.lastId;
    setData(next);
  }, [roomId, peer]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 3000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  useEffect(() => {
    if (!popup) return;
    const timer = setTimeout(() => setPopup(null), 6000);
    return () => clearTimeout(timer);
  }, [popup]);

  const lastId = data?.messages.at(-1)?.id;
  const current = data?.chats.find((c) => c.peer === peer);
  const unread = current?.unread ?? 0;
  const total = data?.chats.reduce((sum, c) => sum + c.unread, 0) ?? 0;

  // Reading the conversation marks it as read.
  useEffect(() => {
    open.current = view !== "closed";
    if (view !== "chat") return;
    end.current?.scrollIntoView({ block: "end" });
    if (lastId && unread > 0) {
      markChatThreadRead(roomId, lastId, peer).then(load, () => {});
    }
  }, [view, lastId, unread, roomId, peer, load]);

  function show(next: "list" | "chat", who: string | null = peer) {
    if (who !== peer) {
      setData((d) => d && { ...d, messages: [] });
      setPeer(who);
      setDraft("");
      setError("");
    }
    setPicking(false);
    setPopup(null);
    setView(next);
  }

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const res = await sendChatMessage(roomId, { body }, peer).catch(() => null);
    if (res?.ok) {
      setDraft("");
      setError("");
      await load();
    } else setError("Not sent. Please try again.");
    setSending(false);
  }

  async function share(file: File | undefined) {
    if (!file || sending) return;
    if (file.size > 2 * 1024 * 1024) {
      return setError("Files must be 2 MB or smaller.");
    }
    setSending(true);
    setError("");
    const res = await uploadChatAttachment(roomId, file, peer).catch(() => null);
    if (res?.ok) await load();
    else {
      setError(
        (await res?.json().catch(() => null))?.error ??
          "Not sent. Please try again."
      );
    }
    setSending(false);
  }

  const badge = (count: number) =>
    count > 0 && (
      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#6D4B83] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
        {count > 99 ? "99+" : count}
      </span>
    );

  const avatar = (name: string, group = false) => (
    <span
      aria-hidden="true"
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${
        group
          ? "bg-[#EEE7F6] text-[#6D4B83]"
          : "bg-[#F4ECFA] text-[#6D4B83]"
      }`}
    >
      {group ? <Users className="h-4 w-4" /> : name.slice(0, 1).toUpperCase()}
    </span>
  );

  return (
    <>
      <button
        type="button"
        aria-expanded={view !== "closed"}
        onClick={() => (view === "closed" ? show("list") : setView("closed"))}
        className={`flex h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83] ${
          view !== "closed"
            ? "border-[#BDA6D3] bg-[#EEE7F6] text-[#5A3C6E]"
            : "border-[#E8E0EF] bg-white text-[#292333] shadow-[0_1px_2px_rgba(41,35,51,0.03)] hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
        }`}
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        <span className="hidden md:inline">Messages</span>
        {badge(total)}
      </button>

      {popup && view === "closed" && (
        <button
          type="button"
          onClick={() => show("chat", popup.peer)}
          className="cs-pop fixed right-3 top-16 z-30 w-72 rounded-2xl border border-[#D7C9E4] bg-white p-3.5 text-left shadow-[0_20px_48px_-14px_rgba(41,35,51,0.2)] transition-colors hover:bg-[#FAF7FD]"
        >
          <span className="block text-xs font-semibold uppercase tracking-wide text-[#6D4B83]">
            New message
          </span>
          <span className="mt-1 block text-sm font-semibold text-[#292333]">
            {popup.name}
          </span>
          <span className="block truncate text-xs text-[#756B80]">
            {popup.preview}
          </span>
        </button>
      )}

      {view !== "closed" && (
        <aside
          aria-label="Messages"
          className="fixed bottom-3 right-3 top-16 z-30 flex w-96 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#E8E0EF] bg-white shadow-[0_24px_60px_-16px_rgba(41,35,51,0.24)]"
        >
          <header className="flex items-center gap-2.5 border-b border-[#E8E0EF] bg-white px-4 py-3">
            {view === "chat" && (
              <button
                type="button"
                aria-label="All conversations"
                onClick={() => setView("list")}
                className="rounded-lg p-1.5 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="flex items-center gap-1.5 truncate text-sm font-semibold text-[#292333]">
                <span className="truncate">
                  {view === "chat"
                    ? peer === null
                      ? (roomName ?? "Team chat")
                      : (current?.name ?? "Chat")
                    : (roomName ? `${roomName} · Messages` : "Messages")}
                </span>
                {view === "chat" && peer !== null && current?.isOwner && (
                  <span className="shrink-0 rounded-full bg-[#EEE7F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#5A3C6E]">
                    Owner
                  </span>
                )}
              </h2>
              {view === "chat" && (
                <p className="text-[11px] text-[#756B80]">
                  {peer === null
                    ? "General Team Chat"
                    : `Private message${roomName ? ` · Shared in ${roomName}` : ""}`}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label="Close messages"
              onClick={() => setView("closed")}
              className="rounded-lg p-1.5 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          {!data && (
            <p className="p-5 text-sm text-[#756B80]">Loading conversations…</p>
          )}

          {data && view === "list" && (
            <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
              {data.chats.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => show("chat", c.peer)}
                  className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors ${
                    c.unread > 0
                      ? "bg-[#EEE7F6]/70 hover:bg-[#EEE7F6]"
                      : "hover:bg-[#F5F0FA]"
                  }`}
                >
                  {avatar(c.name, c.peer === null)}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-[#292333]">
                          {c.name}
                        </span>
                        {c.isOwner && (
                          <span className="shrink-0 rounded-full bg-[#EEE7F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#5A3C6E]">
                            Owner
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-[11px] text-[#756B80]">
                        {c.at && time(c.at)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-[#756B80]">
                        {c.peer === null ? "Team · " : "Direct · "}
                        {c.preview || "No messages yet"}
                      </span>
                      {badge(c.unread)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {data && view === "chat" && (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto bg-[#F5F0FA]/60 p-3.5">
                {data.messages.length === 0 && (
                  <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
                      <MessageSquare className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-3 text-sm font-medium text-[#292333]">
                      No messages yet
                    </p>
                    <p className="mt-1 text-xs text-[#756B80]">
                      Start the conversation by sending a note or file.
                    </p>
                  </div>
                )}
                {data.messages.map((m) => {
                  const mine = m.senderId === data.userId;
                  const link = chatAttachmentUrl(roomId, m.id, peer);
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2 ${
                        mine ? "flex-row-reverse" : ""
                      }`}
                    >
                      {!mine && avatar(m.name)}
                      <div
                        className={`flex max-w-[78%] flex-col ${
                          mine ? "items-end" : "items-start"
                        }`}
                      >
                        {!mine && peer === null && (
                          <p className="mb-0.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold text-[#756B80]">
                            <span>{m.name}</span>
                            {m.isOwner && (
                              <span className="rounded-full bg-[#EEE7F6] px-1.5 py-0.5 text-[9px] font-semibold text-[#5A3C6E]">
                                Owner
                              </span>
                            )}
                          </p>
                        )}
                        <div
                          className={`rounded-2xl px-3.5 py-2 text-sm shadow-[0_1px_2px_rgba(41,35,51,0.04)] ${
                            mine
                              ? "rounded-br-sm bg-[#6D4B83] text-white"
                              : "rounded-bl-sm border border-[#E8E0EF] bg-white text-[#292333]"
                          }`}
                        >
                          {m.fileName ? (
                            <a
                              href={link}
                              download={m.fileName}
                              className="block underline underline-offset-2"
                            >
                              {m.image && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={link}
                                  alt=""
                                  onLoad={() =>
                                    end.current?.scrollIntoView({ block: "end" })
                                  }
                                  className="mb-1.5 max-h-40 rounded-lg"
                                />
                              )}
                              <span className="break-all text-xs">
                                {m.fileName}
                              </span>
                            </a>
                          ) : (
                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {m.body}
                            </p>
                          )}
                        </div>
                        <p className="mt-1 px-1 text-[10px] text-[#756B80]">
                          {time(m.at)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={end} />
              </div>
              {error && (
                <p
                  role="alert"
                  className="border-t border-[#EAC4CD] bg-[#FBF1F3] px-3.5 py-1.5 text-xs text-[#943449]"
                >
                  {error}
                </p>
              )}
              <div className="flex items-center gap-1.5 border-t border-[#E8E0EF] bg-white p-2.5">
                <button
                  type="button"
                  aria-label="Add emoji"
                  title="Emoji"
                  onClick={() => setPicking(!picking)}
                  className="rounded-xl p-2 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#6D4B83]"
                >
                  <Smile className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Share a file"
                  title="Share a file (up to 2 MB)"
                  disabled={sending}
                  onClick={() => attach.current?.click()}
                  className="rounded-xl p-2 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#6D4B83] disabled:opacity-40"
                >
                  <Paperclip className="h-5 w-5" aria-hidden="true" />
                </button>
                <input
                  ref={attach}
                  type="file"
                  hidden
                  onChange={(e) => {
                    share(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <input
                  value={draft}
                  maxLength={2000}
                  aria-label="Message"
                  placeholder="Write a message..."
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && !e.nativeEvent.isComposing && send()
                  }
                  className="cs-input min-w-0 flex-1 py-2"
                />
                <button
                  type="button"
                  onClick={send}
                  disabled={sending || !draft.trim()}
                  aria-label="Send"
                  className="rounded-xl bg-[#6D4B83] p-2.5 text-white shadow-[0_2px_6px_-1px_rgba(109,75,131,0.45)] transition-colors hover:bg-[#5A3C6E] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </aside>
      )}
      {picking && view === "chat" && (
        <EmojiPicker
          onClose={() => setPicking(false)}
          onPick={(emoji) => {
            setDraft((d) => d + emoji);
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
