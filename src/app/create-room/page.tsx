"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { AlertCircle, Globe, Lock, Plus } from "lucide-react";
import AppShell from "@/frontend/components/AppShell";
import { authClient } from "@/frontend/auth/auth-client";

type FormErrors = {
  roomName?: string;
  displayName?: string;
};

export default function CreateRoomPage() {
  const { data: session } = authClient.useSession();
  const [roomName, setRoomName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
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
        body: JSON.stringify({ roomName: trimmedRoom, visibility }),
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
    <AppShell
      activePath="/create-room"
      userName={session?.user.name}
      userEmail={session?.user.email}
      background="form"
    >
      <div className="mx-auto flex max-w-2xl flex-col items-center py-6 sm:py-10">
        <div className="cs-card w-full p-7 sm:p-10">
          <div className="flex flex-col items-center text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
              <Plus size={24} aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#292333] sm:text-3xl">
              Create a New Workspace
            </h1>
            <p className="mt-1.5 max-w-md text-sm text-[#756B80]">
              Set up a fresh collaborative whiteboard with controlled access for
              your team or study group.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="room-name"
                  className="block text-sm font-medium text-[#292333]"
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
                    className="mt-1.5 text-xs font-medium text-[#943449]"
                  >
                    {errors.roomName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="display-name"
                  className="block text-sm font-medium text-[#292333]"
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
                    className="mt-1.5 text-xs font-medium text-[#943449]"
                  >
                    {errors.displayName}
                  </p>
                )}
              </div>
            </div>

            {/* Real visibility selector backed by POST /api/rooms schema */}
            <fieldset>
              <legend className="text-sm font-medium text-[#292333]">
                Visibility
              </legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setVisibility("private")}
                  aria-pressed={visibility === "private"}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                    visibility === "private"
                      ? "border-[#6D4B83] bg-[#EEE7F6]/65 ring-1 ring-[#6D4B83]/30"
                      : "border-[#E8E0EF] bg-white hover:border-[#BDA6D3]"
                  }`}
                >
                  <Lock
                    size={18}
                    className={`mt-0.5 shrink-0 ${
                      visibility === "private" ? "text-[#6D4B83]" : "text-[#756B80]"
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#292333]">
                      Private
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-[#756B80]">
                      Only approved members with an invite link can access.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setVisibility("public")}
                  aria-pressed={visibility === "public"}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                    visibility === "public"
                      ? "border-[#6D4B83] bg-[#EEE7F6]/65 ring-1 ring-[#6D4B83]/30"
                      : "border-[#E8E0EF] bg-white hover:border-[#BDA6D3]"
                  }`}
                >
                  <Globe
                    size={18}
                    className={`mt-0.5 shrink-0 ${
                      visibility === "public" ? "text-[#6D4B83]" : "text-[#756B80]"
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#292333]">
                      Public
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-[#756B80]">
                      Marked as a public room. Server membership rules still protect access.
                    </p>
                  </div>
                </button>
              </div>
            </fieldset>

            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#EAC4CD] bg-[#FBF1F3] px-3.5 py-2.5 text-sm text-[#943449]"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <Link
                href="/workspaces"
                className="inline-flex items-center justify-center rounded-xl border border-[#E8E0EF] bg-white px-5 py-2.5 text-sm font-medium text-[#292333] transition-colors hover:bg-[#EEE7F6]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center rounded-xl bg-[#6D4B83] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_3px_12px_-2px_rgba(109,75,131,0.45)] transition-all hover:bg-[#5A3C6E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83] disabled:opacity-60"
              >
                {submitting ? "Creating..." : "Create Room →"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
