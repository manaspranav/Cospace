"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  DoorOpen,
  LayoutGrid,
  LogOut,
  Mail,
  Plus,
  ShieldCheck,
  User,
} from "lucide-react";
import AmbientBackground from "@/components/AmbientBackground";
import ButtonLink from "@/components/ButtonLink";
import { authClient } from "@/lib/auth-client";

export default function AccountPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  if (isPending) {
    return (
      <main className="relative flex flex-1 flex-col overflow-hidden px-4 py-12 sm:px-6 sm:py-16">
        <AmbientBackground variant="subtle" />
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <div className="h-8 w-44 animate-pulse rounded-lg bg-[#E7E9F1]/80" />
          <div className="cs-card h-56 animate-pulse bg-white/80" />
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
        <AmbientBackground variant="subtle" />
        <div className="cs-card w-full max-w-md p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF0FF] text-[#4F6FE8]">
            <User size={22} aria-hidden="true" />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-[#171A35]">
            Sign in to view your account
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#687086]">
            Access your CoSpace profile, active session and workspaces after logging in.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <ButtonLink href="/login">Log in</ButtonLink>
            <ButtonLink href="/sign-up" variant="secondary">
              Create account
            </ButtonLink>
          </div>
        </div>
      </main>
    );
  }

  const name = session.user.name || "CoSpace member";
  const email = session.user.email || "";
  const initial = name.trim().slice(0, 1).toUpperCase() || "C";

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden px-4 py-10 sm:px-6 sm:py-14">
      <AmbientBackground variant="subtle" />

      <div className="mx-auto w-full max-w-4xl space-y-8">
        {/* Page Header */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4F6FE8]">
              Profile &amp; Session
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#171A35]">
              Your account
            </h1>
            <p className="mt-1.5 text-sm text-[#687086]">
              Manage your CoSpace profile information and jump back into your rooms.
            </p>
          </div>
          <ButtonLink href="/workspaces" variant="secondary">
            <LayoutGrid size={16} aria-hidden="true" />
            Go to Workspaces
          </ButtonLink>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Profile Card */}
          <section className="cs-card overflow-hidden lg:col-span-2">
            <div
              className="flex items-center gap-4 border-b border-[#E7E9F1] px-6 py-6 sm:px-8"
              style={{
                background:
                  "linear-gradient(120deg, rgba(234,240,255,0.65) 0%, rgba(242,239,253,0.45) 55%, rgba(255,255,255,1) 100%)",
              }}
            >
              <span
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl font-bold text-white shadow-[0_6px_16px_-4px_rgba(79,111,232,0.48)]"
                style={{
                  background: "linear-gradient(135deg, #4F6FE8 0%, #A69AEF 100%)",
                }}
              >
                {initial}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold text-[#171A35]">
                  {name}
                </h2>
                <p className="mt-0.5 truncate text-sm text-[#687086]">{email}</p>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-medium text-[#3E5DD4] ring-1 ring-[#D5DDF9]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#4F6FE8]" />
                  Active session
                </span>
              </div>
            </div>

            <div className="divide-y divide-[#E7E9F1] px-6 sm:px-8">
              <div className="flex flex-col gap-1 py-5 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2 text-sm font-medium text-[#687086]">
                  <User size={16} className="text-[#4F6FE8]" aria-hidden="true" />
                  Display name
                </span>
                <span className="text-sm font-semibold text-[#171A35]">
                  {name}
                </span>
              </div>

              <div className="flex flex-col gap-1 py-5 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2 text-sm font-medium text-[#687086]">
                  <Mail size={16} className="text-[#4F6FE8]" aria-hidden="true" />
                  Email address
                </span>
                <span className="break-all text-sm font-semibold text-[#171A35]">
                  {email}
                </span>
              </div>

              <div className="flex flex-col gap-1 py-5 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2 text-sm font-medium text-[#687086]">
                  <ShieldCheck
                    size={16}
                    className="text-[#A69AEF]"
                    aria-hidden="true"
                  />
                  Account security
                </span>
                <span className="text-sm text-[#687086]">
                  Protected by CoSpace session authentication
                </span>
              </div>
            </div>
          </section>

          {/* Right Column: Quick Links + Sign Out */}
          <div className="space-y-6">
            <section className="cs-card p-6">
              <h2 className="text-base font-semibold text-[#171A35]">
                Quick actions
              </h2>
              <p className="mt-1 text-xs leading-5 text-[#687086]">
                Jump straight into a collaborative room.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Link
                  href="/workspaces"
                  className="group flex items-center justify-between rounded-xl border border-[#E7E9F1] bg-[#F7F8FC] px-3.5 py-2.5 text-sm font-medium text-[#171A35] transition-colors hover:border-[#CFD7F6] hover:bg-[#EAF0FF]"
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutGrid size={16} className="text-[#4F6FE8]" aria-hidden="true" />
                    My Workspaces
                  </span>
                  <ArrowRight
                    size={15}
                    className="text-[#687086] transition-transform group-hover:translate-x-0.5 group-hover:text-[#4F6FE8]"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/create-room"
                  className="group flex items-center justify-between rounded-xl border border-[#E7E9F1] bg-[#F7F8FC] px-3.5 py-2.5 text-sm font-medium text-[#171A35] transition-colors hover:border-[#CFD7F6] hover:bg-[#EAF0FF]"
                >
                  <span className="flex items-center gap-2.5">
                    <Plus size={16} className="text-[#4F6FE8]" aria-hidden="true" />
                    Create Room
                  </span>
                  <ArrowRight
                    size={15}
                    className="text-[#687086] transition-transform group-hover:translate-x-0.5 group-hover:text-[#4F6FE8]"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/join-room"
                  className="group flex items-center justify-between rounded-xl border border-[#E7E9F1] bg-[#F7F8FC] px-3.5 py-2.5 text-sm font-medium text-[#171A35] transition-colors hover:border-[#CFD7F6] hover:bg-[#EAF0FF]"
                >
                  <span className="flex items-center gap-2.5">
                    <DoorOpen size={16} className="text-[#A69AEF]" aria-hidden="true" />
                    Join Room
                  </span>
                  <ArrowRight
                    size={15}
                    className="text-[#687086] transition-transform group-hover:translate-x-0.5 group-hover:text-[#4F6FE8]"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </section>

            <section className="cs-card p-6">
              <h2 className="text-base font-semibold text-[#171A35]">Session</h2>
              <p className="mt-1 text-xs leading-5 text-[#687086]">
                Sign out from this browser. Your workspaces remain safely saved.
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#FECDCA] bg-white px-4 py-2.5 text-sm font-semibold text-[#B42318] transition-colors hover:bg-[#FEF3F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318]"
              >
                <LogOut size={16} aria-hidden="true" />
                Sign out
              </button>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
