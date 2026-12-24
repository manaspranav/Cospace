"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
        <p role="alert" className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={handleJoin}
        disabled={joining}
        className="mt-6 w-full rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
      >
        {joining ? "Asking..." : "Ask to join"}
      </button>
    </>
  );
}