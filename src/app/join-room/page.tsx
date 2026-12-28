"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { FormEvent } from "react";
import { ArrowRight, Link2 } from "lucide-react";
import AppShell from "@/frontend/components/AppShell";
import { authClient } from "@/frontend/auth/auth-client";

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
  const { data: session } = authClient.useSession();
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
    <AppShell
      activePath="/join-room"
      userName={session?.user.name}
      userEmail={session?.user.email}
      background="form"
    >
      <div className="mx-auto grid max-w-3xl items-center gap-8 py-8 sm:py-14 md:grid-cols-5">
        <div className="md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
            Enter a room
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#292333]">
            Join an Existing Room
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#756B80]">
            Got a room link or ID from a teammate? Paste it in to jump right in or
            request admission from the owner.
          </p>
          <div className="mt-6 space-y-2 text-xs text-[#756B80]">
            <p className="font-semibold text-[#292333]">Supported formats:</p>
            <p className="rounded-lg bg-white/80 px-3 py-1.5 font-mono text-[11px] ring-1 ring-[#E8E0EF]">
              a3091c7db20e
            </p>
            <p className="rounded-lg bg-white/80 px-3 py-1.5 font-mono text-[11px] ring-1 ring-[#E8E0EF]">
              https://.../invite/&lt;token&gt;
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="cs-card space-y-5 p-7 sm:p-8 md:col-span-3"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
            <Link2 size={20} aria-hidden="true" />
          </div>

          <div>
            <label
              htmlFor="room-input"
              className="block text-sm font-medium text-[#292333]"
            >
              Room ID or invitation link
            </label>
            <input
              id="room-input"
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value)}
              placeholder="Paste room ID or invite link"
              aria-invalid={error ? true : false}
              aria-describedby={error ? "room-input-error" : undefined}
              className="cs-input mt-2"
            />
            {error && (
              <p
                id="room-input-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-[#943449]"
              >
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6D4B83] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_3px_12px_-2px_rgba(109,75,131,0.45)] transition-all hover:bg-[#5A3C6E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83]"
          >
            Join Room
            <ArrowRight size={16} aria-hidden="true" />
          </button>

          <p className="text-center text-xs text-[#756B80]">
            Or{" "}
            <Link
              href="/create-room"
              className="font-semibold text-[#6D4B83] hover:text-[#492F5B]"
            >
              create a new room instead
            </Link>
          </p>
        </form>
      </div>
    </AppShell>
  );
}
