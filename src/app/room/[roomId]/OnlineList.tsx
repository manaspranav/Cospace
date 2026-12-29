"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import EmojiPicker from "./EmojiPicker";
import { findEmoji, QUICK } from "@/shared/domain/reactions";
import { pingPresence, sendReaction } from "@/frontend/services/meeting";

type Person = { userId: string; name: string; role?: string; reaction: string | null; reactedAt: string | null };
type Toast = { key: string; name: string; emoji: string };

function Emoji({ emoji, size }: { emoji: string; size: number }) {
  const found = findEmoji(emoji);
  if (!found) return <span>{emoji}</span>;
  return (
    <Image
      unoptimized
      src={`/reactions/${found.file}.webp`}
      alt={emoji}
      width={size}
      height={size}
    />
  );
}

export default function OnlineList({ roomId }: { roomId: string }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState("");
  // Changing this number makes the effect below check in again straight away.
  const [refresh, setRefresh] = useState(0);

  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  // Reactions already announced, so each one pops up only once.
  const seen = useRef(new Set<string>());

  function announce(online: Person[]) {
    for (const person of online) {
      if (!person.reaction) continue;
      const key = `${person.userId}|${person.reactedAt}`;
      if (seen.current.has(key)) continue;
      seen.current.add(key);
      setToasts((list) => [
        ...list.slice(-3),
        { key, name: person.name, emoji: person.reaction! },
      ]);
      setTimeout(
        () => setToasts((list) => list.filter((t) => t.key !== key)),
        4000
      );
    }
  }

  useEffect(() => {
    let stopped = false;

    // Tells the server "I'm here" and gets back who else is.
    async function checkIn() {
      if (document.hidden) return;
      try {
        const res = await pingPresence(roomId);
        // The room was archived, or this person lost access: reload to show that.
        if (res.status === 404 && !stopped) router.refresh();
        const data = res.ok ? await res.json() : { online: [] };
        if (!stopped) {
          setPeople(data.online);
          announce(data.online);
        }
      } catch {
        // Offline for a moment: the next check will try again.
      }
    }

    checkIn();
    const interval = setInterval(checkIn, 3000);
    document.addEventListener("visibilitychange", checkIn);
    return () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", checkIn);
    };
  }, [roomId, refresh, router]);

  async function react(reaction: string) {
    setError("");
    try {
      const res = await sendReaction(roomId, reaction);
      if (res.ok) setRefresh((count) => count + 1);
      else setError("Could not send the reaction.");
    } catch {
      setError("Network problem. Please try again.");
    }
  }

  return (
    <div className="mt-3">
      <ul aria-label="Online now" className="space-y-1">
        {people.map((person) => (
          <li
            key={person.userId}
            className="flex items-center gap-2.5 rounded-xl px-1 py-1.5 text-sm text-[#292333]"
          >
            <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EEE7F6] text-xs font-semibold text-[#5A3C6E]">
              {person.name.slice(0, 1).toUpperCase()}
              <span
                aria-label="online"
                className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#6D4B83]"
              />
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate">{person.name}</span>
              {person.role === "owner" && (
                <span className="shrink-0 rounded-full bg-[#EEE7F6] px-2 py-0.5 text-[10px] font-semibold text-[#5A3C6E]">
                  Owner
                </span>
              )}
            </span>
            {person.reaction && <Emoji emoji={person.reaction} size={22} />}
          </li>
        ))}
      </ul>

      <div className="mt-4 border-t border-[#E8E0EF] pt-3">
        <h3 className="text-xs font-semibold text-[#756B80]">Send a reaction</h3>
        <div className="mt-2 grid grid-cols-6 gap-0.5">
          {QUICK.map(({ emoji, label }) => (
            <button
              key={emoji}
              type="button"
              title={label}
              aria-label={label}
              onClick={() => react(emoji)}
              className="grid h-10 place-items-center rounded-xl transition-transform hover:scale-110 hover:bg-[#EEE7F6] active:scale-95 motion-reduce:transform-none"
            >
              <Emoji emoji={emoji} size={24} />
            </button>
          ))}
          <button
            type="button"
            aria-label="More reactions"
            aria-expanded={picking}
            onClick={() => setPicking(!picking)}
            className="grid h-10 place-items-center rounded-xl text-lg font-medium text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
          >
            +
          </button>
        </div>
      </div>

      {picking && (
        <EmojiPicker
          onClose={() => setPicking(false)}
          onPick={(emoji) => {
            setPicking(false);
            react(emoji);
          }}
        />
      )}

      {/* Pop-ups that tell everyone in the room who reacted. */}
      <ul
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-30 space-y-2"
      >
        {toasts.map((toast) => (
          <li
            key={toast.key}
            className="cs-pop flex items-center gap-3 rounded-full border border-[#E8E0EF] bg-white py-2 pl-2 pr-4 text-sm text-[#292333] shadow-[0_12px_32px_-10px_rgba(41,35,51,0.18)]"
          >
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-full bg-[#EEE7F6] text-xs font-semibold text-[#6D4B83]"
            >
              {toast.name.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <span className="font-semibold">{toast.name}</span> reacted
            </span>
            <Emoji emoji={toast.emoji} size={30} />
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-xs text-[#943449]">
          {error}
        </p>
      )}
    </div>
  );
}
