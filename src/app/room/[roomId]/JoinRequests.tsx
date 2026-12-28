"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Person = { userId: string; name: string; email: string };

// The owner's pop-up for people waiting to come in.
export default function JoinRequests({ roomId }: { roomId: string }) {
  const router = useRouter();
  const [people, setPeople] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = `/api/rooms/${roomId}/join-requests`;

  useEffect(() => {
    let stopped = false;
    async function check() {
      try {
        const res = await fetch(url);
        if (res.ok && !stopped) setPeople((await res.json()).requests);
      } catch {
        // Offline for a moment: the next check will try again.
      }
    }
    check();
    const timer = setInterval(check, 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [url]);

  async function answer(userId: string, admit: boolean) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, admit }),
      });
      if (res.ok || res.status === 404) {
        setPeople((list) => list.filter((p) => p.userId !== userId));
        router.refresh();
      } else setError("Could not answer the request. Try again.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  }

  if (people.length === 0) return null;

  return (
    <section
      aria-live="polite"
      className="fixed left-1/2 top-16 z-30 max-h-[60vh] w-[min(25rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#D7C9E4] bg-white p-4 shadow-[0_20px_48px_-14px_rgba(41,35,51,0.22)]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#292333]">
          Waiting to join
        </h2>
        <span className="rounded-full bg-[#EEE7F6] px-2 py-0.5 text-xs font-semibold text-[#5A3C6E]">
          {people.length}
        </span>
      </div>
      <ul className="mt-3 space-y-2.5">
        {people.map((person) => (
          <li
            key={person.userId}
            className="flex items-center gap-2.5 rounded-xl border border-[#E8E0EF] bg-[#F5F0FA] p-2.5"
          >
            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EEE7F6] text-xs font-semibold text-[#6D4B83]"
            >
              {person.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[#292333]">
                {person.name}
              </p>
              <p className="truncate text-xs text-[#756B80]">{person.email}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => answer(person.userId, false)}
              className="rounded-lg border border-[#E8E0EF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
            >
              Deny
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => answer(person.userId, true)}
              className="rounded-lg bg-[#6D4B83] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#5A3C6E]"
            >
              Admit
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-xs text-[#943449]">
          {error}
        </p>
      )}
    </section>
  );
}
