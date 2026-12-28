"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageSquare, Paperclip, Send, Smile, Users, X } from "lucide-react";
import EmojiPicker from "./EmojiPicker";

type Message = {
  id: number;
  senderId: string;
  name: string;
  body: string;
  at: string;
  fileName: string | null;
  image: boolean;
};
type Summary = {
  key: string;
  peer: string | null;
  name: string;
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

export default function Chat({ roomId }: { roomId: string }) {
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
  const base = `/api/rooms/${roomId}/chat`;
  const query = peer ? `?with=${encodeURIComponent(peer)}` : "";
  const url = base + query;

  const load = useCallback(async () => {
    const res = await fetch(url).catch(() => null);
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
  }, [url]);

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
      fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastId }),
      }).then(load, () => {});
    }
  }, [view, lastId, unread, url, load]);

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
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    }).catch(() => null);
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
    const res = await fetch(
      `${base}/file${query ? `${query}&` : "?"}name=${encodeURIComponent(file.name)}`,
      { method: "POST", body: file }
    ).catch(() => null);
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
      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#4F6FE8] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
        {count > 99 ? "99+" : count}
      </span>
    );

  const avatar = (name: string, group = false) => (
    <span
      aria-hidden="true"
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${
        group
          ? "bg-[#EAF0FF] text-[#4F6FE8]"
          : "bg-[#F2EFFD] text-[#5B4CD1]"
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
        className={`flex h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8] ${
          view !== "closed"
            ? "border-[#CFD7F6] bg-[#EAF0FF] text-[#3E5DD4]"
            : "border-[#E7E9F1] bg-white text-[#171A35] shadow-[0_1px_2px_rgba(23,26,53,0.03)] hover:border-[#CFD7F6] hover:bg-[#F7F9FF]"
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
          className="cs-pop fixed right-3 top-16 z-30 w-72 rounded-2xl border border-[#D5DDF9] bg-white p-3.5 text-left shadow-[0_20px_48px_-14px_rgba(23,26,53,0.2)] transition-colors hover:bg-[#F7F9FF]"
        >
          <span className="block text-xs font-semibold uppercase tracking-wide text-[#4F6FE8]">
            New message
          </span>
          <span className="mt-1 block text-sm font-semibold text-[#171A35]">
            {popup.name}
          </span>
          <span className="block truncate text-xs text-[#687086]">
            {popup.preview}
          </span>
        </button>
      )}

      {view !== "closed" && (
        <aside
          aria-label="Messages"
          className="fixed bottom-3 right-3 top-16 z-30 flex w-96 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#E7E9F1] bg-white shadow-[0_24px_60px_-16px_rgba(23,26,53,0.24)]"
        >
          <header className="flex items-center gap-2.5 border-b border-[#E7E9F1] bg-white px-4 py-3">
            {view === "chat" && (
              <button
                type="button"
                aria-label="All conversations"
                onClick={() => setView("list")}
                className="rounded-lg p-1.5 text-[#687086] transition-colors hover:bg-[#F2F4FA] hover:text-[#171A35]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold text-[#171A35]">
                {view === "chat" ? (current?.name ?? "Chat") : "Messages"}
              </h2>
              {view === "chat" && (
                <p className="text-[11px] text-[#687086]">
                  {peer === null ? "Team conversation" : "Private message"}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label="Close messages"
              onClick={() => setView("closed")}
              className="rounded-lg p-1.5 text-[#687086] transition-colors hover:bg-[#F2F4FA] hover:text-[#171A35]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          {!data && (
            <p className="p-5 text-sm text-[#687086]">Loading conversations…</p>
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
                      ? "bg-[#EAF0FF]/70 hover:bg-[#EAF0FF]"
                      : "hover:bg-[#F7F8FC]"
                  }`}
                >
                  {avatar(c.name, c.peer === null)}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-[#171A35]">
                        {c.name}
                      </span>
                      <span className="shrink-0 text-[11px] text-[#687086]">
                        {c.at && time(c.at)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-[#687086]">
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
              <div className="flex-1 space-y-3 overflow-y-auto bg-[#F7F8FC]/60 p-3.5">
                {data.messages.length === 0 && (
                  <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#EAF0FF] text-[#4F6FE8]">
                      <MessageSquare className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-3 text-sm font-medium text-[#171A35]">
                      No messages yet
                    </p>
                    <p className="mt-1 text-xs text-[#687086]">
                      Start the conversation by sending a note or file.
                    </p>
                  </div>
                )}
                {data.messages.map((m) => {
                  const mine = m.senderId === data.userId;
                  const link = `${base}/file${query ? `${query}&` : "?"}id=${m.id}`;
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
                          <p className="mb-0.5 px-1 text-[11px] font-semibold text-[#687086]">
                            {m.name}
                          </p>
                        )}
                        <div
                          className={`rounded-2xl px-3.5 py-2 text-sm shadow-[0_1px_2px_rgba(23,26,53,0.04)] ${
                            mine
                              ? "rounded-br-sm bg-[#4F6FE8] text-white"
                              : "rounded-bl-sm border border-[#E7E9F1] bg-white text-[#171A35]"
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
                        <p className="mt-1 px-1 text-[10px] text-[#687086]">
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
                  className="border-t border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-1.5 text-xs text-[#B42318]"
                >
                  {error}
                </p>
              )}
              <div className="flex items-center gap-1.5 border-t border-[#E7E9F1] bg-white p-2.5">
                <button
                  type="button"
                  aria-label="Add emoji"
                  title="Emoji"
                  onClick={() => setPicking(!picking)}
                  className="rounded-xl p-2 text-[#687086] transition-colors hover:bg-[#EAF0FF] hover:text-[#4F6FE8]"
                >
                  <Smile className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Share a file"
                  title="Share a file (up to 2 MB)"
                  disabled={sending}
                  onClick={() => attach.current?.click()}
                  className="rounded-xl p-2 text-[#687086] transition-colors hover:bg-[#EAF0FF] hover:text-[#4F6FE8] disabled:opacity-40"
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
                  className="rounded-xl bg-[#4F6FE8] p-2.5 text-white shadow-[0_2px_6px_-1px_rgba(79,111,232,0.45)] transition-colors hover:bg-[#3E5DD4] disabled:opacity-40"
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
