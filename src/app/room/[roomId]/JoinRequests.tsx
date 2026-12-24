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
    <section aria-live="polite" className="fixed left-1/2 top-16 z-30 max-h-[60vh] w-[min(24rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#e4e1d8] bg-white p-4 shadow-2xl">
      <h2 className="text-sm font-semibold">Waiting to join ({people.length})</h2>
      <ul className="mt-2 space-y-3">
        {people.map((person) => (
          <li key={person.userId} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{person.name}</p>
              <p className="truncate text-xs text-slate-500">{person.email}</p>
            </div>
            <button type="button" disabled={busy} onClick={() => answer(person.userId, false)} className="rounded-lg border border-[#e4e1d8] px-3 py-1.5 text-xs font-medium hover:bg-[#F5F3ED]">Deny</button>
            <button type="button" disabled={busy} onClick={() => answer(person.userId, true)} className="rounded-lg bg-[#3D8277] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#326b62]">Admit</button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-xs text-[#a8482f]">{error}</p>}
    </section>
  );
}
