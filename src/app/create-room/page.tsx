"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { AlertCircle, ArrowLeft, Plus } from "lucide-react";
import AmbientBackground from "@/components/AmbientBackground";

type FormErrors = {
  roomName?: string;
  displayName?: string;
};

export default function CreateRoomPage() {
  const [roomName, setRoomName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const router = useRouter();

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmedRoom = roomName.trim();
    const trimmedName = displayName.trim();
    const newErrors: FormErrors = {};

    if (!trimmedRoom) {
      newErrors.roomName = "Please enter a room name.";
    } else if (trimmedRoom.length < 3) {
      newErrors.roomName = "Room name must be at least 3 characters.";
    }

    if (!trimmedName) {
      newErrors.displayName = "Please enter your display name.";
    } else if (trimmedName.length < 2) {
      newErrors.displayName = "Display name must be at least 2 characters.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setServerError("");
    setSubmitting(true);

    let roomId: string;
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName: trimmedRoom }),
      });

      if (res.status === 401) {
        router.push("/login");
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? "Could not create the room.");
        setSubmitting(false);
        return;
      }
      roomId = data.roomId;
    } catch {
      setServerError("Network problem. Please try again.");
      setSubmitting(false);
      return;
    }

    try {
      sessionStorage.setItem(
        `cospace:room:${roomId}`,
        JSON.stringify({ roomName: trimmedRoom, displayName: trimmedName })
      );
    } catch {
      // Storage can be blocked by the browser. We still open the room.
    }

    router.push(`/room/${roomId}`);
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
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF0FF] text-[#4F6FE8]">
            <Plus size={22} aria-hidden="true" />
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#171A35]">
            Create a room
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-[#687086]">
            Start a new shared whiteboard workspace and invite your team.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="room-name"
                className="block text-sm font-medium text-[#171A35]"
              >
                Room name
              </label>
              <input
                id="room-name"
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="e.g. Project Brainstorm"
                aria-invalid={errors.roomName ? true : false}
                aria-describedby={errors.roomName ? "room-name-error" : undefined}
                className="cs-input mt-1.5"
              />
              {errors.roomName && (
                <p
                  id="room-name-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[#B42318]"
                >
                  {errors.roomName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="display-name"
                className="block text-sm font-medium text-[#171A35]"
              >
                Your display name
              </label>
              <input
                id="display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Manas"
                aria-invalid={errors.displayName ? true : false}
                aria-describedby={
                  errors.displayName ? "display-name-error" : undefined
                }
                className="cs-input mt-1.5"
              />
              {errors.displayName && (
                <p
                  id="display-name-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[#B42318]"
                >
                  {errors.displayName}
                </p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-sm text-[#B42318]"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#4F6FE8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_2px_10px_-2px_rgba(79,111,232,0.48)] transition-all hover:bg-[#3E5DD4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8] disabled:opacity-60"
            >
              {submitting ? "Creating..." : "Create Room"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
