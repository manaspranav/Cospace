"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  FolderKanban,
  Info,
  MessageSquare,
  Paperclip,
  Search,
  Send,
  Smile,
  User,
  Users,
  X,
} from "lucide-react";
import type {
  PrivateChatItem,
  TeamChatItem,
} from "@/shared/domain/messaging-overview";
import {
  fetchChatThread,
  markChatThreadRead,
  sendChatMessage,
  uploadChatAttachment,
} from "@/frontend/services/chat";
import EmojiPicker from "@/app/room/[roomId]/EmojiPicker";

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

type ThreadSummary = {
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

type ChatPayload = {
  messages: Message[];
  userId: string;
  chats: ThreadSummary[];
};

const fmtShortTime = (at: string | null) => {
  if (!at) return "";
  const d = new Date(at);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
};

const fmtMessageTime = (at: string) =>
  new Date(at).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function MessagesClient({
  userId,
  initialTeamChats,
  initialPrivateChats,
}: {
  userId: string;
  initialTeamChats: TeamChatItem[];
  initialPrivateChats: PrivateChatItem[];
}) {
  const [teamChats, setTeamChats] = useState<TeamChatItem[]>(initialTeamChats);
  const [privateChats, setPrivateChats] =
    useState<PrivateChatItem[]>(initialPrivateChats);

  const [tab, setTab] = useState<"team" | "private">(
    initialTeamChats.length > 0 ? "team" : "private"
  );
  const [search, setSearch] = useState("");

  // Active selection
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    initialTeamChats[0]?.workspaceId ?? ""
  );
  const [selectedPeerId, setSelectedPeerId] = useState<string>(
    initialPrivateChats[0]?.peerId ?? ""
  );
  const [selectedPeerWorkspaceId, setSelectedPeerWorkspaceId] =
    useState<string>(initialPrivateChats[0]?.primaryWorkspaceId ?? "");

  // Responsive layout state
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [showDetails, setShowDetails] = useState(true);

  // Active conversation thread
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const [copiedRoomId, setCopiedRoomId] = useState<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const attach = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  async function copyRoomId(workspaceId: string) {
    try {
      await navigator.clipboard.writeText(workspaceId);
      setCopiedRoomId(workspaceId);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedRoomId((curr) => (curr === workspaceId ? null : curr));
      }, 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts; ignore silently.
    }
  }

  const activeTeam = useMemo(
    () => teamChats.find((t) => t.workspaceId === selectedTeamId) ?? null,
    [teamChats, selectedTeamId]
  );

  const activePerson = useMemo(
    () => privateChats.find((p) => p.peerId === selectedPeerId) ?? null,
    [privateChats, selectedPeerId]
  );

  const activeRoomId =
    tab === "team"
      ? (activeTeam?.workspaceId ?? "")
      : (activePerson?.sharedWorkspaces.some(
          (sw) => sw.workspaceId === selectedPeerWorkspaceId
        )
          ? selectedPeerWorkspaceId
          : (activePerson?.primaryWorkspaceId ?? ""));

  const activePeer = tab === "private" ? (activePerson?.peerId ?? null) : null;

  const base = activeRoomId ? `/api/rooms/${activeRoomId}/chat` : "";
  const query = activePeer ? `?with=${encodeURIComponent(activePeer)}` : "";

  // Keep left-panel previews and unread counts fresh from active thread responses.
  const applyLiveSummary = useCallback(
    (roomId: string, peerId: string | null, chats: ThreadSummary[]) => {
      if (peerId === null) {
        const general = chats.find((c) => c.peer === null);
        if (!general) return;
        setTeamChats((prev) =>
          prev.map((item) =>
            item.workspaceId === roomId
              ? {
                  ...item,
                  lastId: general.lastId,
                  preview: general.preview,
                  lastSender: general.lastSender,
                  at: general.at,
                  unread: general.unread,
                }
              : item
          )
        );
      } else {
        const dm = chats.find((c) => c.peer === peerId);
        if (!dm) return;
        setPrivateChats((prev) =>
          prev.map((person) => {
            if (person.peerId !== peerId) return person;
            const sharedWorkspaces = person.sharedWorkspaces.map((sw) =>
              sw.workspaceId === roomId
                ? {
                    ...sw,
                    lastId: dm.lastId,
                    preview: dm.preview,
                    at: dm.at,
                    unread: dm.unread,
                  }
                : sw
            );
            const totalUnread = sharedWorkspaces.reduce(
              (sum, sw) => sum + sw.unread,
              0
            );
            return {
              ...person,
              sharedWorkspaces,
              unread: totalUnread,
              preview: dm.preview || person.preview,
              at: dm.at || person.at,
              lastId: Math.max(person.lastId, dm.lastId),
            };
          })
        );
      }
    },
    []
  );

  const loadThread = useCallback(async () => {
    if (!activeRoomId) return;
    const res = await fetchChatThread(activeRoomId, activePeer, {
      cache: "no-store",
    }).catch(() => null);
    if (!res?.ok) {
      setLoadingThread(false);
      return;
    }
    const payload: ChatPayload = await res.json();
    setMessages(payload.messages);
    setLoadingThread(false);
    applyLiveSummary(activeRoomId, activePeer, payload.chats);
  }, [activeRoomId, activePeer, applyLiveSummary]);

  useEffect(() => {
    if (!activeRoomId) return;
    const first = setTimeout(loadThread, 0);
    const timer = setInterval(loadThread, 3000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [activeRoomId, activePeer, loadThread]);

  // Mark active conversation read when new unread messages arrive.
  const activeLastId = messages.at(-1)?.id;
  const activeUnread =
    tab === "team"
      ? (activeTeam?.unread ?? 0)
      : (activePerson?.sharedWorkspaces.find(
          (sw) => sw.workspaceId === activeRoomId
        )?.unread ?? 0);

  useEffect(() => {
    if (!activeRoomId) return;
    end.current?.scrollIntoView({ block: "end" });
    if (activeLastId && activeUnread > 0) {
      markChatThreadRead(activeRoomId, activeLastId, activePeer).then(
        loadThread,
        () => {}
      );
    }
  }, [activeLastId, activeUnread, activeRoomId, activePeer, loadThread]);

  const totalTeamUnread = useMemo(
    () => teamChats.reduce((sum, c) => sum + c.unread, 0),
    [teamChats]
  );
  const totalPrivateUnread = useMemo(
    () => privateChats.reduce((sum, p) => sum + p.unread, 0),
    [privateChats]
  );

  const filteredTeamChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teamChats;
    return teamChats.filter(
      (c) =>
        c.workspaceName.toLowerCase().includes(q) ||
        c.workspaceId.toLowerCase().includes(q) ||
        c.preview.toLowerCase().includes(q) ||
        c.members.some((m) => m.name.toLowerCase().includes(q))
    );
  }, [teamChats, search]);

  const filteredPrivateChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return privateChats;
    return privateChats.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.preview.toLowerCase().includes(q) ||
        p.sharedWorkspaces.some((sw) =>
          sw.workspaceName.toLowerCase().includes(q)
        )
    );
  }, [privateChats, search]);

  function openTeam(workspaceId: string) {
    setTab("team");
    setSelectedTeamId(workspaceId);
    setMessages([]);
    setLoadingThread(true);
    setDraft("");
    setError("");
    setPicking(false);
    setMobileShowThread(true);
  }

  function openPerson(person: PrivateChatItem, wsId?: string) {
    setTab("private");
    setSelectedPeerId(person.peerId);
    setSelectedPeerWorkspaceId(wsId ?? person.primaryWorkspaceId);
    setMessages([]);
    setLoadingThread(true);
    setDraft("");
    setError("");
    setPicking(false);
    setMobileShowThread(true);
  }

  async function send() {
    const body = draft.trim();
    if (!body || !activeRoomId || sending) return;
    setSending(true);
    const res = await sendChatMessage(activeRoomId, { body }, activePeer).catch(
      () => null
    );
    if (res?.ok) {
      setDraft("");
      setError("");
      await loadThread();
    } else {
      setError("Message not sent. Please try again.");
    }
    setSending(false);
  }

  async function shareFile(file: File | undefined) {
    if (!file || !activeRoomId || sending) return;
    if (file.size > 2 * 1024 * 1024) {
      return setError("Files must be 2 MB or smaller.");
    }
    setSending(true);
    setError("");
    const res = await uploadChatAttachment(activeRoomId, file, activePeer).catch(
      () => null
    );
    if (res?.ok) await loadThread();
    else {
      setError(
        (await res?.json().catch(() => null))?.error ??
          "Could not upload file."
      );
    }
    setSending(false);
  }

  // Empty state when user has no workspaces at all
  if (teamChats.length === 0 && privateChats.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-16">
        <div className="cs-card flex flex-col items-center px-6 py-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
            <MessageSquare size={24} aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#292333]">
            No conversations yet
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-6 text-[#756B80]">
            Join or create a workspace to unlock team chats organised by room
            and private conversations with your collaborators.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/create-room"
              className="rounded-xl bg-[#6D4B83] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5A3C6E]"
            >
              Create Room
            </Link>
            <Link
              href="/join-room"
              className="rounded-xl border border-[#E8E0EF] bg-white px-5 py-2.5 text-sm font-medium text-[#292333] hover:bg-[#EEE7F6]"
            >
              Join Room
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeSharedWorkspaceName =
    tab === "private"
      ? (activePerson?.sharedWorkspaces.find(
          (sw) => sw.workspaceId === activeRoomId
        )?.workspaceName ?? "")
      : "";

  const hasActiveConversation =
    (tab === "team" && activeTeam !== null) ||
    (tab === "private" && activePerson !== null && activeRoomId !== "");

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] min-h-[36rem] w-full max-w-[90rem] flex-col gap-3">
      {/* Compact page title */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#292333]">
            Messages
          </h1>
          <p className="text-xs text-[#756B80]">
            Workspace team conversations and direct chats with collaborators.
          </p>
        </div>
      </header>

      {/* Three-panel layout */}
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-[#E8E0EF] bg-white shadow-[0_10px_32px_-14px_rgba(68,44,86,0.16)]">
        {/* LEFT PANEL: Tabs + Search + Workspace/Person List */}
        <aside
          className={`${
            mobileShowThread ? "hidden md:flex" : "flex"
          } w-full shrink-0 flex-col border-r border-[#E8E0EF] bg-[#FAF7FD]/70 md:w-80 lg:w-[21rem]`}
        >
          {/* Separated Team Chat / Private Chat tabs */}
          <div className="border-b border-[#E8E0EF] p-3">
            <div
              role="tablist"
              aria-label="Conversation type"
              className="grid grid-cols-2 gap-1 rounded-xl bg-[#EEE7F6]/80 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "team"}
                onClick={() => {
                  setTab("team");
                  setError("");
                  setPicking(false);
                  if (!selectedTeamId && teamChats[0]) {
                    setSelectedTeamId(teamChats[0].workspaceId);
                  }
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all ${
                  tab === "team"
                    ? "bg-white text-[#492F5B] shadow-[0_1px_4px_rgba(41,35,51,0.1)]"
                    : "text-[#756B80] hover:text-[#292333]"
                }`}
              >
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                Team Chat
                {totalTeamUnread > 0 && (
                  <span className="rounded-full bg-[#6D4B83] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {totalTeamUnread > 99 ? "99+" : totalTeamUnread}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === "private"}
                onClick={() => {
                  setTab("private");
                  setError("");
                  setPicking(false);
                  if (!selectedPeerId && privateChats[0]) {
                    setSelectedPeerId(privateChats[0].peerId);
                    setSelectedPeerWorkspaceId(
                      privateChats[0].primaryWorkspaceId
                    );
                  }
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all ${
                  tab === "private"
                    ? "bg-white text-[#492F5B] shadow-[0_1px_4px_rgba(41,35,51,0.1)]"
                    : "text-[#756B80] hover:text-[#292333]"
                }`}
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                Private Chat
                {totalPrivateUnread > 0 && (
                  <span className="rounded-full bg-[#6D4B83] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {totalPrivateUnread > 99 ? "99+" : totalPrivateUnread}
                  </span>
                )}
              </button>
            </div>

            {/* Search input */}
            <div className="relative mt-2.5">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#756B80]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  tab === "team"
                    ? "Search workspaces..."
                    : "Search people or workspaces..."
                }
                aria-label={
                  tab === "team"
                    ? "Search workspace chats"
                    : "Search private chats"
                }
                className="cs-input bg-white py-2 pl-9 text-xs"
              />
            </div>
          </div>

          {/* Section label */}
          <div className="px-4 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#756B80]">
            {tab === "team"
              ? `Team Chats (${filteredTeamChats.length})`
              : `People (${filteredPrivateChats.length})`}
          </div>

          {/* Conversation list */}
          <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-3">
            {tab === "team" ? (
              filteredTeamChats.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-[#756B80]">
                  {search
                    ? "No workspaces match your search."
                    : "You are not in any workspaces yet."}
                </p>
              ) : (
                filteredTeamChats.map((ws) => {
                  const active = ws.workspaceId === selectedTeamId;
                  const copied = copiedRoomId === ws.workspaceId;
                  return (
                    <div
                      key={ws.workspaceId}
                      className={`group relative flex w-full flex-col gap-2 rounded-xl p-3 text-left transition-colors ${
                        active
                          ? "bg-[#EEE7F6] ring-1 ring-[#D7C9E4]"
                          : "hover:bg-white"
                      }`}
                    >
                      {/* Stretched button keeps the whole item clickable without nesting buttons */}
                      <button
                        type="button"
                        aria-label={`Open ${ws.workspaceName} (${ws.workspaceId}) team chat`}
                        aria-pressed={active}
                        onClick={() => openTeam(ws.workspaceId)}
                        className="absolute inset-0 z-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6D4B83]"
                      />

                      <div className="pointer-events-none relative z-10 flex items-start gap-3">
                        <span
                          aria-hidden="true"
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${
                            active
                              ? "bg-[#6D4B83] text-white"
                              : "bg-white text-[#6D4B83] ring-1 ring-[#E8E0EF]"
                          }`}
                        >
                          <FolderKanban className="h-[18px] w-[18px]" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-[#292333]">
                              {ws.workspaceName}
                            </span>
                            {ws.at && (
                              <span className="shrink-0 text-[10px] text-[#756B80]">
                                {fmtShortTime(ws.at)}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-medium text-[#6D4B83]">
                            {ws.channelLabel}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-tight ${
                                active
                                  ? "bg-white/90 text-[#492F5B] ring-1 ring-[#D7C9E4]"
                                  : "bg-[#F5F0FA] text-[#6D4B83] ring-1 ring-[#E8E0EF]"
                              }`}
                            >
                              <span>Room ID:</span>
                              <span className="font-mono">{ws.workspaceId}</span>
                            </span>
                            <button
                              type="button"
                              aria-label={
                                copied
                                  ? `Copied Room ID ${ws.workspaceId}`
                                  : `Copy Room ID ${ws.workspaceId}`
                              }
                              title={copied ? "Copied!" : "Copy Room ID"}
                              onClick={(e) => {
                                e.stopPropagation();
                                copyRoomId(ws.workspaceId);
                              }}
                              className={`pointer-events-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6D4B83] ${
                                copied
                                  ? "bg-[#6D4B83] text-white"
                                  : "text-[#756B80] hover:bg-[#EEE7F6] hover:text-[#492F5B]"
                              }`}
                            >
                              {copied ? (
                                <>
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <Copy className="h-3 w-3" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="truncate text-xs text-[#756B80]">
                              {ws.preview || "No messages yet"}
                            </span>
                            {ws.unread > 0 && (
                              <span className="shrink-0 rounded-full bg-[#6D4B83] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                                {ws.unread > 99 ? "99+" : ws.unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Member avatars row */}
                      <div className="pointer-events-none relative z-10 flex items-center justify-between pl-[3.25rem]">
                        <div className="flex -space-x-1.5">
                          {ws.members.slice(0, 4).map((m) => (
                            <span
                              key={m.userId}
                              title={m.name}
                              className="grid h-5 w-5 place-items-center rounded-full border border-white bg-[#E5D7F1] text-[9px] font-bold text-[#492F5B]"
                            >
                              {initialsOf(m.name)}
                            </span>
                          ))}
                          {ws.members.length > 4 && (
                            <span className="grid h-5 w-5 place-items-center rounded-full border border-white bg-[#F5F0FA] text-[9px] font-semibold text-[#756B80]">
                              +{ws.members.length - 4}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#756B80]">
                          {ws.members.length}{" "}
                          {ws.members.length === 1 ? "member" : "members"}
                        </span>
                      </div>
                    </div>
                  );
                })
              )
            ) : filteredPrivateChats.length === 0 ? (
              <p className="px-3 py-8 text-center text-xs text-[#756B80]">
                {search
                  ? "No people or shared workspaces match your search."
                  : "Invite collaborators into a workspace to start private chats."}
              </p>
            ) : (
              filteredPrivateChats.map((person) => {
                const active = person.peerId === selectedPeerId;
                return (
                  <button
                    key={person.peerId}
                    type="button"
                    onClick={() => openPerson(person)}
                    className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition-colors ${
                      active
                        ? "bg-[#EEE7F6] ring-1 ring-[#D7C9E4]"
                        : "hover:bg-white"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
                      style={{
                        background: active
                          ? "#6D4B83"
                          : "linear-gradient(135deg, #8E6FA8 0%, #BDA6D3 100%)",
                      }}
                    >
                      {initialsOf(person.name)}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#292333]">
                          {person.name}
                        </span>
                        {person.at && (
                          <span className="shrink-0 text-[10px] text-[#756B80]">
                            {fmtShortTime(person.at)}
                          </span>
                        )}
                      </div>

                      {/* Genuinely shared workspace collaboration context */}
                      <p className="mt-0.5 truncate text-[11px] text-[#6D4B83]">
                        Collaborated in:{" "}
                        {person.sharedWorkspaces
                          .map((sw) => sw.workspaceName)
                          .join(" · ")}
                      </p>

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-[#756B80]">
                          {person.preview || "No messages yet"}
                        </span>
                        {person.unread > 0 && (
                          <span className="shrink-0 rounded-full bg-[#6D4B83] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                            {person.unread > 99 ? "99+" : person.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* CENTRE PANEL: Active Conversation */}
        <section
          className={`${
            mobileShowThread ? "flex" : "hidden md:flex"
          } min-w-0 flex-1 flex-col bg-white`}
        >
          {!hasActiveConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
                <MessageSquare className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-[#292333]">
                Select a conversation
              </h2>
              <p className="mt-1 max-w-xs text-xs text-[#756B80]">
                Choose a workspace under Team Chat or a collaborator under
                Private Chat to start messaging.
              </p>
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E8E0EF] bg-white px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    onClick={() => setMobileShowThread(false)}
                    className="rounded-lg p-1.5 text-[#756B80] hover:bg-[#EEE7F6] md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {tab === "team" && activeTeam ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]"
                      >
                        <FolderKanban className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-bold text-[#292333] sm:text-[15px]">
                          {activeTeam.workspaceName}
                        </h2>
                        <p className="truncate text-xs text-[#756B80]">
                          {activeTeam.channelLabel} ·{" "}
                          {activeTeam.members.length}{" "}
                          {activeTeam.members.length === 1
                            ? "member"
                            : "members"}
                        </p>
                      </div>
                    </>
                  ) : activePerson ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
                        style={{
                          background:
                            "linear-gradient(135deg, #6D4B83 0%, #BDA6D3 100%)",
                        }}
                      >
                        {initialsOf(activePerson.name)}
                      </span>
                      <div className="min-w-0">
                        <h2 className="flex items-center gap-1.5 truncate text-sm font-bold text-[#292333] sm:text-[15px]">
                          <span className="truncate">{activePerson.name}</span>
                          {teamChats
                            .find((t) => t.workspaceId === activeRoomId)
                            ?.members.find((m) => m.userId === activePerson.peerId)
                            ?.role === "owner" && (
                            <span className="shrink-0 rounded-full bg-[#EEE7F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#5A3C6E]">
                              Owner
                            </span>
                          )}
                        </h2>
                        <p className="truncate text-xs text-[#756B80]">
                          Private chat · Shared in{" "}
                          <span className="font-medium text-[#6D4B83]">
                            {activeSharedWorkspaceName}
                          </span>
                          {activePerson.sharedWorkspaces.length > 1
                            ? ` +${activePerson.sharedWorkspaces.length - 1} more`
                            : ""}
                        </p>
                      </div>
                    </>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {activeRoomId && (
                    <Link
                      href={`/room/${activeRoomId}`}
                      className="hidden items-center gap-1 rounded-xl border border-[#E8E0EF] bg-[#FAF7FD] px-3 py-1.5 text-xs font-semibold text-[#6D4B83] transition-colors hover:bg-[#EEE7F6] sm:inline-flex"
                    >
                      Open Board
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowDetails((v) => !v)}
                    aria-pressed={showDetails}
                    aria-label={showDetails ? "Hide details" : "Show details"}
                    title={showDetails ? "Hide details" : "Show details"}
                    className={`rounded-xl border p-2 transition-colors ${
                      showDetails
                        ? "border-[#BDA6D3] bg-[#EEE7F6] text-[#492F5B]"
                        : "border-[#E8E0EF] bg-white text-[#756B80] hover:bg-[#FAF7FD] hover:text-[#292333]"
                    }`}
                  >
                    <Info className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </header>

              {/* Workspace thread switcher when two people share multiple workspaces */}
              {tab === "private" &&
                activePerson &&
                activePerson.sharedWorkspaces.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#E8E0EF] bg-[#FAF7FD] px-4 py-2">
                    <span className="shrink-0 text-[11px] font-medium text-[#756B80]">
                      Workspace context:
                    </span>
                    {activePerson.sharedWorkspaces.map((sw) => {
                      const isCurrent = sw.workspaceId === activeRoomId;
                      return (
                        <button
                          key={sw.workspaceId}
                          type="button"
                          onClick={() => openPerson(activePerson, sw.workspaceId)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            isCurrent
                              ? "bg-[#6D4B83] text-white"
                              : "bg-white text-[#292333] ring-1 ring-[#E8E0EF] hover:bg-[#EEE7F6]"
                          }`}
                        >
                          {sw.workspaceName}
                          {sw.unread > 0 && !isCurrent && (
                            <span className="rounded-full bg-[#6D4B83] px-1 text-[9px] text-white">
                              {sw.unread}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

              {/* Message History */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF7FD]/55 p-4 sm:p-5">
                {loadingThread && messages.length === 0 && (
                  <p className="py-10 text-center text-xs text-[#756B80]">
                    Loading messages…
                  </p>
                )}

                {!loadingThread && messages.length === 0 && (
                  <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
                      <MessageSquare className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-3 text-sm font-semibold text-[#292333]">
                      {tab === "team"
                        ? `Welcome to ${activeTeam?.workspaceName ?? "this workspace"}`
                        : `Start chatting with ${activePerson?.name ?? ""}`}
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-[#756B80]">
                      Send a message, emoji or file (up to 2 MB) to get started.
                    </p>
                  </div>
                )}

                {messages.map((m) => {
                  const mine = m.senderId === userId;
                  const link = `${base}/file${query ? `${query}&` : "?"}id=${m.id}`;
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2.5 ${
                        mine ? "flex-row-reverse" : ""
                      }`}
                    >
                      {!mine && (
                        <span
                          aria-hidden="true"
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EEE7F6] text-[11px] font-bold text-[#6D4B83]"
                        >
                          {initialsOf(m.name)}
                        </span>
                      )}
                      <div
                        className={`flex max-w-[78%] flex-col sm:max-w-[70%] ${
                          mine ? "items-end" : "items-start"
                        }`}
                      >
                        {!mine && tab === "team" && (
                          <span className="mb-0.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold text-[#756B80]">
                            <span>{m.name}</span>
                            {m.isOwner && (
                              <span className="rounded-full bg-[#EEE7F6] px-1.5 py-0.5 text-[9px] font-semibold text-[#5A3C6E]">
                                Owner
                              </span>
                            )}
                          </span>
                        )}
                        <div
                          className={`rounded-2xl px-4 py-2.5 text-sm shadow-[0_1px_2px_rgba(41,35,51,0.05)] ${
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
                                  className="mb-1.5 max-h-52 rounded-lg"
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
                        <span className="mt-1 px-1 text-[10px] text-[#756B80]">
                          {fmtMessageTime(m.at)}
                        </span>
                      </div>
                    </div>
                  );
                })}
                <div ref={end} />
              </div>

              {error && (
                <p
                  role="alert"
                  className="border-t border-[#EAC4CD] bg-[#FBF1F3] px-4 py-2 text-xs text-[#943449]"
                >
                  {error}
                </p>
              )}

              {/* Message Composer */}
              <div className="flex shrink-0 items-center gap-2 border-t border-[#E8E0EF] bg-white p-3 sm:px-4">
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
                    shareFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <input
                  value={draft}
                  maxLength={2000}
                  aria-label="Message"
                  placeholder={
                    tab === "team"
                      ? `Message ${activeTeam?.workspaceName ?? "team"}...`
                      : `Message ${activePerson?.name ?? ""}...`
                  }
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && !e.nativeEvent.isComposing && send()
                  }
                  className="cs-input min-w-0 flex-1 py-2.5"
                />
                <button
                  type="button"
                  onClick={send}
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                  className="rounded-xl bg-[#6D4B83] p-2.5 text-white shadow-[0_2px_8px_-2px_rgba(109,75,131,0.45)] transition-colors hover:bg-[#5A3C6E] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </section>

        {/* RIGHT PANEL: Collapsible Workspace / Person Context */}
        {showDetails && hasActiveConversation && (
          <aside className="hidden w-72 shrink-0 flex-col border-l border-[#E8E0EF] bg-[#FAF7FD]/60 xl:flex">
            <div className="flex items-center justify-between border-b border-[#E8E0EF] px-4 py-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#756B80]">
                {tab === "team" ? "Workspace Details" : "Collaborator Info"}
              </h3>
              <button
                type="button"
                aria-label="Close details panel"
                onClick={() => setShowDetails(false)}
                className="rounded-lg p-1 text-[#756B80] hover:bg-[#EEE7F6] hover:text-[#292333]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              {tab === "team" && activeTeam ? (
                <>
                  <div className="flex flex-col items-center rounded-2xl border border-[#E8E0EF] bg-white p-5 text-center">
                    <span
                      aria-hidden="true"
                      className="grid h-14 w-14 place-items-center rounded-2xl text-white shadow-[0_6px_16px_-4px_rgba(109,75,131,0.45)]"
                      style={{
                        background:
                          "linear-gradient(135deg, #6D4B83 0%, #BDA6D3 100%)",
                      }}
                    >
                      <FolderKanban className="h-6 w-6" />
                    </span>
                    <h4 className="mt-3 text-base font-bold text-[#292333]">
                      {activeTeam.workspaceName}
                    </h4>
                    <p className="mt-0.5 text-xs text-[#756B80]">
                      {activeTeam.channelLabel}
                    </p>
                    <Link
                      href={`/room/${activeTeam.workspaceId}`}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#6D4B83] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5A3C6E]"
                    >
                      Open Whiteboard
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h5 className="flex items-center gap-1.5 text-xs font-semibold text-[#756B80]">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        Participants ({activeTeam.members.length})
                      </h5>
                    </div>
                    <ul className="space-y-1.5">
                      {activeTeam.members.map((m) => (
                        <li
                          key={m.userId}
                          className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 ring-1 ring-[#E8E0EF]"
                        >
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#EEE7F6] text-[10px] font-bold text-[#6D4B83]">
                            {initialsOf(m.name)}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#292333]">
                            {m.name}
                            {m.userId === userId ? " (you)" : ""}
                          </span>
                          {m.role === "owner" && (
                            <span className="rounded-full bg-[#EEE7F6] px-2 py-0.5 text-[10px] font-semibold text-[#6D4B83]">
                              Owner
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : activePerson ? (
                <>
                  <div className="flex flex-col items-center rounded-2xl border border-[#E8E0EF] bg-white p-5 text-center">
                    <span
                      aria-hidden="true"
                      className="grid h-16 w-16 place-items-center rounded-full text-xl font-bold text-white shadow-[0_6px_16px_-4px_rgba(109,75,131,0.45)]"
                      style={{
                        background:
                          "linear-gradient(135deg, #6D4B83 0%, #BDA6D3 100%)",
                      }}
                    >
                      {initialsOf(activePerson.name)}
                    </span>
                    <h4 className="mt-3 text-base font-bold text-[#292333]">
                      {activePerson.name}
                    </h4>
                    <p className="mt-0.5 text-xs text-[#756B80]">
                      {activePerson.sharedWorkspaces.length} shared{" "}
                      {activePerson.sharedWorkspaces.length === 1
                        ? "workspace"
                        : "workspaces"}
                    </p>
                  </div>

                  <div>
                    <h5 className="mb-2 text-xs font-semibold text-[#756B80]">
                      Collaborated in
                    </h5>
                    <ul className="space-y-2">
                      {activePerson.sharedWorkspaces.map((sw) => {
                        const isActive = sw.workspaceId === activeRoomId;
                        return (
                          <li
                            key={sw.workspaceId}
                            className={`rounded-xl border p-3 transition-colors ${
                              isActive
                                ? "border-[#BDA6D3] bg-[#EEE7F6]/70"
                                : "border-[#E8E0EF] bg-white"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                href={`/room/${sw.workspaceId}`}
                                className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#292333] hover:text-[#6D4B83]"
                              >
                                <FolderKanban
                                  className="h-3.5 w-3.5 shrink-0 text-[#6D4B83]"
                                  aria-hidden="true"
                                />
                                <span className="truncate">
                                  {sw.workspaceName}
                                </span>
                              </Link>
                              {sw.unread > 0 && (
                                <span className="rounded-full bg-[#6D4B83] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                                  {sw.unread}
                                </span>
                              )}
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  openPerson(activePerson, sw.workspaceId)
                                }
                                className={`text-[11px] font-medium ${
                                  isActive
                                    ? "text-[#492F5B]"
                                    : "text-[#6D4B83] hover:underline"
                                }`}
                              >
                                {isActive ? "Active chat" : "View chat"}
                              </button>
                              <span className="text-[#D7C9E4]">·</span>
                              <Link
                                href={`/room/${sw.workspaceId}`}
                                className="text-[11px] font-medium text-[#756B80] hover:text-[#6D4B83]"
                              >
                                Open room
                              </Link>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </>
              ) : null}
            </div>
          </aside>
        )}
      </div>

      {picking && (
        <EmojiPicker
          onClose={() => setPicking(false)}
          onPick={(emoji) => {
            setDraft((d) => d + emoji);
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}
