"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Clock, XCircle } from "lucide-react";
import AmbientBackground from "@/components/AmbientBackground";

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
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
      <AmbientBackground variant="auth" />

      <div
        role="status"
        className="cs-card w-full max-w-md p-8 text-center text-[#171A35]"
      >
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${
            declined
              ? "bg-[#FEF3F2] text-[#B42318]"
              : "bg-[#EAF0FF] text-[#4F6FE8]"
          }`}
        >
          {declined ? (
            <XCircle size={22} aria-hidden="true" />
          ) : (
            <Clock size={22} className="cs-pulse-soft" aria-hidden="true" />
          )}
        </div>

        <h1 className="mt-5 text-xl font-bold text-[#171A35]">
          {declined ? "You weren’t let in" : "Waiting for the owner"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#687086]">
          {declined
            ? "The owner declined your request to join this room."
            : "Keep this page open. You’ll enter the room automatically as soon as the owner admits you."}
        </p>

        <Link
          href="/workspaces"
          className="mt-6 inline-flex items-center justify-center rounded-xl border border-[#E7E9F1] bg-white px-5 py-2.5 text-sm font-medium text-[#171A35] transition-colors hover:border-[#CFD7F6] hover:bg-[#F7F9FF]"
        >
          Back to my workspaces
        </Link>
      </div>
    </main>
  );
}
