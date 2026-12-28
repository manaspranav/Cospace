"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";

export default function JoinButton({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(false);

  async function handleJoin() {
    setError("");
    setJoining(true);

    try {
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      // The session ended after the page loaded: log in, then come back.
      if (res.status === 401) {
        router.push(`/login?next=/invite/${token}`);
        return;
      }

      const data = await res.json();
      if (res.ok) {
        router.push(data.waiting ? `/waiting/${data.roomId}` : `/room/${data.roomId}`);
        return;
      }
      setError(data.error ?? "Could not join the room.");
    } catch {
      setError("Network problem. Please try again.");
    }

    setJoining(false);
  }

  return (
    <>
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-left text-sm text-[#B42318]"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      <button
        type="button"
        onClick={handleJoin}
        disabled={joining}
        className="mt-6 w-full rounded-xl bg-[#4F6FE8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_2px_10px_-2px_rgba(79,111,232,0.48)] transition-all hover:bg-[#3E5DD4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8] disabled:opacity-60"
      >
        {joining ? "Asking..." : "Ask to join"}
      </button>
    </>
  );
}
