"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Lock,
  LogOut,
  Mail,
  Settings,
  ShieldCheck,
  User,
} from "lucide-react";
import AppShell from "@/frontend/components/AppShell";
import ButtonLink from "@/frontend/components/ButtonLink";
import { authClient } from "@/frontend/auth/auth-client";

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
      <AppShell activePath="/account" background="workspace">
        <div className="mx-auto w-full max-w-5xl space-y-6">
          <div className="h-9 w-48 animate-pulse rounded-xl bg-[#E8E0EF]" />
          <div className="cs-card h-64 animate-pulse bg-white/80" />
        </div>
      </AppShell>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F5F0FA] px-4 py-16">
        <div className="cs-card w-full max-w-md p-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EEE7F6] text-[#6D4B83]">
            <User size={22} aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#292333]">
            Sign in to view your account
          </h1>
          <p className="mt-2 text-sm text-[#756B80]">
            Log in to see your CoSpace profile and manage your active session.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <ButtonLink href="/login">Log in</ButtonLink>
            <ButtonLink href="/sign-up" variant="secondary">
              Create account
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  const name = session.user.name || "CoSpace member";
  const email = session.user.email || "";
  const initial = name.trim().slice(0, 1).toUpperCase() || "C";

  return (
    <AppShell
      activePath="/account"
      userName={name}
      userEmail={email}
      background="workspace"
    >
      <div className="mx-auto w-full max-w-5xl space-y-7">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
              Profile &amp; Session
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#292333]">
              My Account
            </h1>
            <p className="mt-1 text-sm text-[#756B80]">
              Manage your profile information, session and security details.
            </p>
          </div>

          <ButtonLink href="/settings" variant="secondary">
            <Settings size={16} aria-hidden="true" />
            Preferences
          </ButtonLink>
        </header>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left profile identity card */}
          <section className="cs-card flex flex-col items-center p-7 text-center lg:col-span-4">
            <span
              aria-hidden="true"
              className="grid h-20 w-20 place-items-center rounded-full text-3xl font-bold text-white shadow-[0_8px_22px_-6px_rgba(109,75,131,0.5)]"
              style={{
                background: "linear-gradient(135deg, #6D4B83 0%, #BDA6D3 100%)",
              }}
            >
              {initial}
            </span>

            <h2 className="mt-4 text-lg font-bold text-[#292333]">{name}</h2>
            <p className="mt-0.5 break-all text-xs text-[#756B80]">{email}</p>

            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#EEE7F6] px-3 py-1 text-xs font-semibold text-[#6D4B83]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6D4B83]" />
              Signed in
            </span>

            <div className="mt-6 w-full space-y-2 border-t border-[#E8E0EF] pt-5 text-left">
              <Link
                href="/workspaces"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[#292333] hover:bg-[#FAF7FD]"
              >
                <span>Dashboard</span>
                <ArrowRight size={14} className="text-[#756B80]" aria-hidden="true" />
              </Link>
              <Link
                href="/settings"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[#292333] hover:bg-[#FAF7FD]"
              >
                <span>Appearance &amp; Settings</span>
                <ArrowRight size={14} className="text-[#756B80]" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {/* Right structured details */}
          <div className="space-y-6 lg:col-span-8">
            <section className="cs-card overflow-hidden">
              <div className="border-b border-[#E8E0EF] px-6 py-4">
                <h2 className="text-base font-semibold text-[#292333]">
                  Profile Information
                </h2>
                <p className="text-xs text-[#756B80]">
                  Details shown to collaborators inside shared workspaces.
                </p>
              </div>
              <div className="divide-y divide-[#E8E0EF] px-6">
                <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <span className="inline-flex items-center gap-2 text-sm text-[#756B80]">
                    <User size={15} className="text-[#6D4B83]" aria-hidden="true" />
                    Full name
                  </span>
                  <span className="text-sm font-semibold text-[#292333]">
                    {name}
                  </span>
                </div>
                <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <span className="inline-flex items-center gap-2 text-sm text-[#756B80]">
                    <Mail size={15} className="text-[#6D4B83]" aria-hidden="true" />
                    Email address
                  </span>
                  <span className="break-all text-sm font-semibold text-[#292333]">
                    {email}
                  </span>
                </div>
              </div>
            </section>

            <section className="cs-card p-6">
              <div className="flex items-start gap-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
                  <ShieldCheck size={19} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-[#292333]">
                    Security &amp; Session
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-[#756B80]">
                    Your CoSpace session is managed securely with Better Auth. Room
                    membership, editing rights and chat visibility are always
                    verified on the server.
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#756B80]">
                    <Lock size={13} className="text-[#6D4B83]" aria-hidden="true" />
                    Sign out anytime to end your active session on this browser.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex justify-end border-t border-[#E8E0EF] pt-4">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#EAC4CD] bg-white px-4 py-2.5 text-sm font-semibold text-[#943449] transition-colors hover:bg-[#FBF1F3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#943449]"
                >
                  <LogOut size={16} aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
