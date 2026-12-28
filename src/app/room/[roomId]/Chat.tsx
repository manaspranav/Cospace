"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageSquare, X } from "lucide-react";

type Message = { id: number; senderId: string; name: string; body: string; at: string };
type Data = { messages: Message[]; unread: number; userId: string };

const time = (at: string) => new Date(at).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function Chat({ roomId }: { roomId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [view, setView] = useState<"closed" | "list" | "chat">("closed");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [popup, setPopup] = useState<Message | null>(null);
  const seen = useRef<number | null>(null); // newest message already noticed
  const open = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const url = `/api/rooms/${roomId}/chat`;

  const load = useCallback(async () => {
    const res = await fetch(url).catch(() => null);
    if (!res?.ok) return;
    const next: Data = await res.json();
    const last = next.messages.at(-1);
    // Announce only what arrives after the page opened, and only while closed.
    if (seen.current !== null && last && last.id > seen.current && last.senderId !== next.userId && !open.current) setPopup(last);
    seen.current = last?.id ?? 0;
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
  const unread = data?.unread ?? 0;

  // Reading the conversation marks it as read.
  useEffect(() => {
    open.current = view !== "closed";
    if (view !== "chat") return;
    end.current?.scrollIntoView({ block: "end" });
    if (lastId && unread > 0) {
      fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lastId }) }).then(load, () => {});
    }
  }, [view, lastId, unread, url, load]);

  function show(next: "list" | "chat") {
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

  const latest = data?.messages.at(-1);
  const badge = unread > 0 && <span className="rounded-full bg-[#ff7a7a] px-1.5 text-xs font-bold text-white">{unread > 99 ? "99+" : unread}</span>;

  return (
    <>
      <button type="button" aria-expanded={view !== "closed"} onClick={() => (view === "closed" ? show("list") : setView("closed"))}
        className="flex h-9 items-center gap-2 rounded-lg border border-[#e9e9ee] bg-white px-3 text-sm font-semibold hover:bg-[#f7f7f8]">
        <MessageSquare className="h-4 w-4" /><span className="hidden md:inline">Messages</span>{badge}
      </button>

      {popup && view === "closed" && (
        <button type="button" onClick={() => show("chat")} className="fixed right-3 top-16 z-30 w-72 rounded-2xl border border-[#e9e9ee] bg-white p-3 text-left shadow-2xl">
          <span className="block text-sm font-semibold">{popup.name}</span>
          <span className="block truncate text-sm text-slate-600">{popup.body}</span>
        </button>
      )}

      {view !== "closed" && (
        <aside aria-label="Messages" className="fixed bottom-3 right-3 top-16 z-30 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col rounded-2xl border border-[#e9e9ee] bg-white shadow-2xl">
          <header className="flex items-center gap-2 border-b border-[#e9e9ee] px-4 py-3">
            {view === "chat" && <button type="button" aria-label="All conversations" onClick={() => setView("list")}>←</button>}
            <h2 className="flex-1 text-sm font-semibold">{view === "chat" ? "Team chat" : "Messages"}</h2>
            <button type="button" aria-label="Close messages" onClick={() => setView("closed")}><X className="h-4 w-4" /></button>
          </header>

          {!data && <p className="p-4 text-sm text-slate-600">Loading…</p>}

          {data && view === "list" && (
            <button type="button" onClick={() => show("chat")} className={`m-2 rounded-xl p-3 text-left hover:bg-[#f7f7f8] ${unread > 0 ? "bg-[#efeff3]" : ""}`}>
              <span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">Team chat</span>{badge}</span>
              <span className="block truncate text-sm text-slate-600">{latest ? `${latest.name}: ${latest.body}` : "No messages yet"}</span>
              {latest && <span className="block text-xs text-slate-500">{time(latest.at)}</span>}
            </button>
          )}

          {data && view === "chat" && (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto p-3">
                {data.messages.length === 0 && <p className="text-sm text-slate-600">No messages yet. Say hello.</p>}
                {data.messages.map((m) => (
                  <div key={m.id} className="flex gap-2">
                    <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#efeff3] text-xs font-semibold">{m.name.slice(0, 1).toUpperCase()}</span>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500"><span className="font-semibold text-[#17132e]">{m.senderId === data.userId ? "You" : m.name}</span> · {time(m.at)}</p>
                      <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
                    </div>
                  </div>
                ))}
                <div ref={end} />
              </div>
              {error && <p role="alert" className="px-3 text-xs text-red-600">{error}</p>}
              <div className="flex gap-2 border-t border-[#e9e9ee] p-2">
                <input value={draft} maxLength={2000} aria-label="Message" placeholder="Write a message" onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send()} className="min-w-0 flex-1 rounded-xl border border-[#e9e9ee] px-3 py-2 text-sm" />
                <button type="button" onClick={send} disabled={sending || !draft.trim()} className="rounded-xl bg-[#17132e] px-3 text-sm font-semibold text-white disabled:opacity-40">Send</button>
              </div>
            </>
          )}
        </aside>
      )}
    </>
  );
}
