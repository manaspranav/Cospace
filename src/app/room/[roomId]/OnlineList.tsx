"use client";

import { useEffect, useState } from "react";

type Person = { userId: string; name: string };

export default function OnlineList({ roomId }: { roomId: string }) {
  const [people, setPeople] = useState<Person[]>([]);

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
  }, [roomId]);

  if (people.length === 0) return null;

  return (
    <ul aria-label="Online now" className="mt-3 flex flex-wrap gap-2">
      {people.map((person) => (
        <li
          key={person.userId}
          className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
        >
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-green-500" />
          {person.name}
        </li>
      ))}
    </ul>
  );
}