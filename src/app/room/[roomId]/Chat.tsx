"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageSquare, Paperclip, Send, Smile, Users, X } from "lucide-react";
import EmojiPicker from "./EmojiPicker";

type Message = { id: number; senderId: string; name: string; body: string; at: string; fileName: string | null; image: boolean };
type Summary = { key: string; peer: string | null; name: string; lastId: number; preview: string; lastSender: string; at: string | null; unread: number };
type Data = { messages: Message[]; userId: string; chats: Summary[] };

const time = (at: string) => new Date(at).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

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
    if (seen.current !== null && newest.lastId > seen.current && newest.lastSender !== next.userId && !open.current) setPopup(newest);
    seen.current = newest.lastId;
    setData(next);
  }, [url]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 3000);
    return () => { clearTimeout(first); clearInterval(timer); };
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
      fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lastId }) }).then(load, () => {});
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
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) }).catch(() => null);
    if (res?.ok) {
      setDraft("");
      setError("");
      await load();
    } else setError("Not sent. Please try again.");
    setSending(false);
  }

  async function share(file: File | undefined) {
    if (!file || sending) return;
    if (file.size > 2 * 1024 * 1024) return setError("Files must be 2 MB or smaller.");
    setSending(true);
    setError("");
    const res = await fetch(`${base}/file${query ? `${query}&` : "?"}name=${encodeURIComponent(file.name)}`, { method: "POST", body: file }).catch(() => null);
    if (res?.ok) await load();
    else setError((await res?.json().catch(() => null))?.error ?? "Not sent. Please try again.");
    setSending(false);
  }

  const badge = (count: number) => count > 0 && <span className="rounded-full bg-[#ff7a7a] px-1.5 text-xs font-bold text-white">{count > 99 ? "99+" : count}</span>;
  const avatar = (name: string, group = false) => (
    <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${group ? "bg-[#17132e] text-white" : "bg-[#efeff3]"}`}>
      {group ? <Users className="h-4 w-4" /> : name.slice(0, 1).toUpperCase()}
    </span>
  );

  return (
    <>
      <button type="button" aria-expanded={view !== "closed"} onClick={() => (view === "closed" ? show("list") : setView("closed"))}
        className="flex h-9 items-center gap-2 rounded-lg border border-[#e9e9ee] bg-white px-3 text-sm font-semibold hover:bg-[#f7f7f8]">
        <MessageSquare className="h-4 w-4" /><span className="hidden md:inline">Messages</span>{badge(total)}
      </button>

      {popup && view === "closed" && (
        <button type="button" onClick={() => show("chat", popup.peer)} className="fixed right-3 top-16 z-30 w-72 rounded-2xl border border-[#e9e9ee] bg-white p-3 text-left shadow-2xl">
          <span className="block text-sm font-semibold">{popup.name}</span>
          <span className="block truncate text-sm text-slate-600">{popup.preview}</span>
        </button>
      )}

      {view !== "closed" && (
        <aside aria-label="Messages" className="fixed bottom-3 right-3 top-16 z-30 flex w-96 max-w-[calc(100vw-1.5rem)] flex-col rounded-2xl border border-[#e9e9ee] bg-white shadow-2xl">
          <header className="flex items-center gap-2 border-b border-[#e9e9ee] px-4 py-3">
            {view === "chat" && <button type="button" aria-label="All conversations" onClick={() => setView("list")}>←</button>}
            <h2 className="flex-1 text-sm font-semibold">{view === "chat" ? current?.name ?? "Chat" : "Messages"}</h2>
            <button type="button" aria-label="Close messages" onClick={() => setView("closed")}><X className="h-4 w-4" /></button>
          </header>

          {!data && <p className="p-4 text-sm text-slate-600">Loading…</p>}

          {data && view === "list" && (
            <div className="flex-1 overflow-y-auto p-2">
              {data.chats.map((c) => (
                <button key={c.key} type="button" onClick={() => show("chat", c.peer)} className={`flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-[#f7f7f8] ${c.unread > 0 ? "bg-[#efeff3]" : ""}`}>
                  {avatar(c.name, c.peer === null)}
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2"><span className="truncate text-sm font-semibold">{c.name}</span><span className="shrink-0 text-xs text-slate-500">{c.at && time(c.at)}</span></span>
                    <span className="flex justify-between gap-2"><span className="truncate text-sm text-slate-600">{c.preview || "No messages yet"}</span>{badge(c.unread)}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {data && view === "chat" && (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto p-3">
                {data.messages.length === 0 && <p className="text-sm text-slate-600">No messages yet. Say hello.</p>}
                {data.messages.map((m) => {
                  const mine = m.senderId === data.userId;
                  const link = `${base}/file${query ? `${query}&` : "?"}id=${m.id}`;
                  return (
                    <div key={m.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                      {!mine && avatar(m.name)}
                      <div className={`flex max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
                        {!mine && peer === null && <p className="text-xs font-semibold">{m.name}</p>}
                        <div className={`rounded-2xl px-3 py-2 text-sm ${mine ? "rounded-br-sm bg-[#17132e] text-white" : "rounded-bl-sm bg-[#efeff3]"}`}>
                          {m.fileName ? (
                            <a href={link} download={m.fileName} className="block underline">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {m.image && <img src={link} alt="" onLoad={() => end.current?.scrollIntoView({ block: "end" })} className="mb-1 max-h-40 rounded-lg" />}
                              <span className="break-all">{m.fileName}</span>
                            </a>
                          ) : (
                            <p className="whitespace-pre-wrap break-words">{m.body}</p>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">{time(m.at)}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={end} />
              </div>
              {error && <p role="alert" className="px-3 text-xs text-red-600">{error}</p>}
              <div className="flex items-center gap-1 border-t border-[#e9e9ee] p-2">
                <button type="button" aria-label="Add emoji" title="Emoji" onClick={() => setPicking(!picking)} className="rounded-lg p-2 hover:bg-[#efeff3]"><Smile className="h-5 w-5" /></button>
                <button type="button" aria-label="Share a file" title="Share a file (up to 2 MB)" disabled={sending} onClick={() => attach.current?.click()} className="rounded-lg p-2 hover:bg-[#efeff3] disabled:opacity-40"><Paperclip className="h-5 w-5" /></button>
                <input ref={attach} type="file" hidden onChange={(e) => { share(e.target.files?.[0]); e.target.value = ""; }} />
                <input value={draft} maxLength={2000} aria-label="Message" placeholder="Write a message" onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send()} className="min-w-0 flex-1 rounded-xl border border-[#e9e9ee] px-3 py-2 text-sm" />
                <button type="button" onClick={send} disabled={sending || !draft.trim()} aria-label="Send" className="rounded-xl bg-[#17132e] p-2.5 text-white disabled:opacity-40"><Send className="h-4 w-4" /></button>
              </div>
            </>
          )}
        </aside>
      )}
      {picking && view === "chat" && <EmojiPicker onClose={() => setPicking(false)} onPick={(emoji) => { setDraft((d) => d + emoji); setPicking(false); }} />}
    </>
  );
}
