"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

export default function WaitingPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const router = useRouter();
  const [declined, setDeclined] = useState(false);

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/rooms/${roomId}/join-requests/me`);
        if (!res.ok) return;
        const { status } = await res.json();
        if (status === "member") router.replace(`/room/${roomId}`);
        if (status === "none") setDeclined(true);
      } catch {
        // Try again on the next tick.
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [roomId, router]);

  return (
    <main className="flex flex-1 items-center justify-center bg-[#F5F3ED] px-4 py-16">
      <div role="status" className="w-full max-w-sm rounded-2xl border border-[#e4e1d8] bg-white p-8 text-center text-[#202A2E]">
        <h1 className="text-xl font-semibold">{declined ? "You weren’t let in" : "Waiting for the owner"}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {declined ? "The owner declined your request." : "Keep this page open. You’ll enter the room as soon as the owner admits you."}
        </p>
        <Link href="/workspaces" className="mt-5 inline-block text-sm font-medium text-[#2c6158] underline">Back to my workspaces</Link>
      </div>
    </main>
  );
}
