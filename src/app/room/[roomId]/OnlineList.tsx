"use client";

import { useEffect, useState } from "react";

type Person = { userId: string; name: string; reaction: string | null };

const REACTIONS = ["👍", "❤️", "🎉", "😂"];

export default function OnlineList({ roomId }: { roomId: string }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState("");
  // Changing this number makes the effect below check in again straight away.
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let stopped = false;

    // Tells the server "I'm here" and gets back who else is.
    async function checkIn() {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/rooms/${roomId}/presence`, { method: "POST" });
        const data = res.ok ? await res.json() : { online: [] };
        if (!stopped) setPeople(data.online);
      } catch {
        // Offline for a moment: the next check will try again.
      }
    }

    checkIn();
    const interval = setInterval(checkIn, 5000);
    document.addEventListener("visibilitychange", checkIn);
    return () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", checkIn);
    };
  }, [roomId, refresh]);

  async function react(reaction: string) {
    setError("");
    try {
      const res = await fetch(`/api/rooms/${roomId}/presence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reaction }),
      });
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
          <li key={person.userId} className="flex items-center gap-2.5 py-1 text-sm">
            <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#DDEBE5] text-xs font-semibold text-[#2c6158]">
              {person.name.slice(0, 1).toUpperCase()}
              <span aria-label="online" className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#3D8277]" />
            </span>
            <span className="min-w-0 flex-1 truncate">{person.name}</span>
            {person.reaction && <span>{person.reaction}</span>}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex justify-between border-t border-[#e4e1d8] pt-3">
        {REACTIONS.map((reaction) => (
          <button
            key={reaction}
            type="button"
            aria-label={`React ${reaction}`}
            onClick={() => react(reaction)}
            className="cs-btn px-2.5 py-1 text-base"
          >
            {reaction}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}