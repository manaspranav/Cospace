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
      <ul aria-label="Online now" className="flex flex-wrap gap-2">
        {people.map((person) => (
          <li
            key={person.userId}
            className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
          >
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-green-500" />
            {person.name}
            {person.reaction && <span className="text-base">{person.reaction}</span>}
          </li>
        ))}
      </ul>

      <div className="mt-2 flex gap-2">
        {REACTIONS.map((reaction) => (
          <button
            key={reaction}
            type="button"
            aria-label={`React ${reaction}`}
            onClick={() => react(reaction)}
            className="rounded-lg border border-slate-300 px-2.5 py-1 text-base hover:bg-slate-50"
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