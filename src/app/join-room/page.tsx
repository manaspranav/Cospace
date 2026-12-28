"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { FormEvent } from "react";
import { ArrowLeft, DoorOpen } from "lucide-react";
import AmbientBackground from "@/components/AmbientBackground";

// Turns what was typed into a page on our own site, or null if it isn't recognised.
function destinationFor(input: string): string | null {
  const text = input.trim();

  const invite = text.match(/\/invite\/([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/);
  if (invite) {
    return `/invite/${invite[1]}`;
  }

  const fromLink = text.match(/\/room\/([A-Za-z0-9_-]+)/);
  if (fromLink) {
    return `/room/${fromLink[1]}`;
  }

  if (/^[A-Za-z0-9_-]{3,64}$/.test(text)) {
    return `/room/${text}`;
  }

  return null;
}

export default function JoinRoomPage() {
  const [roomInput, setRoomInput] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const destination = destinationFor(roomInput);

    if (!destination) {
      setError("Enter a valid room ID or invitation link.");
      return;
    }

    setError("");
    router.push(destination);
  }

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-14 sm:py-20">
      <AmbientBackground variant="auth" />

      <div className="w-full max-w-md">
        <Link
          href="/workspaces"
          className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#687086] transition-colors hover:text-[#171A35]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to workspaces
        </Link>

        <div className="cs-card p-7 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2EFFD] text-[#6B5CE7]">
            <DoorOpen size={21} aria-hidden="true" />
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#171A35]">
            Join a room
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-[#687086]">
            Paste a room ID or invitation link to open a shared workspace with your team.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="room-input"
                className="block text-sm font-medium text-[#171A35]"
              >
                Room ID or invitation link
              </label>
              <input
                id="room-input"
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="e.g. a3091c7db20e or https://.../invite/..."
                aria-invalid={error ? true : false}
                aria-describedby={error ? "room-input-error" : "room-input-hint"}
                className="cs-input mt-1.5"
              />
              {error ? (
                <p
                  id="room-input-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[#B42318]"
                >
                  {error}
                </p>
              ) : (
                <p id="room-input-hint" className="mt-1.5 text-xs text-[#687086]">
                  Works with full invite URLs, room links, or 12-character room IDs.
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#4F6FE8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_2px_10px_-2px_rgba(79,111,232,0.48)] transition-all hover:bg-[#3E5DD4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8]"
            >
              Join Room
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#687086]">
            Need a new space instead?{" "}
            <Link
              href="/create-room"
              className="font-semibold text-[#4F6FE8] transition-colors hover:text-[#3E5DD4]"
            >
              Create a room
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
