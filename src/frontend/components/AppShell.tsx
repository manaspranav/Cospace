"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Archive,
  DoorOpen,
  FolderKanban,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  User,
  Users,
  X,
} from "lucide-react";
import AmbientBackground from "./AmbientBackground";
import Logo from "./Logo";
import { authClient } from "@/frontend/auth/auth-client";

type NavItem = {
  label: string;
  href: string;
  icon: "dashboard" | "my" | "shared" | "archives" | "messages" | "account" | "settings";
};

const PRIMARY_NAV: NavItem[] = [
  { label: "Dashboard", href: "/workspaces", icon: "dashboard" },
  { label: "My Workspaces", href: "/workspaces/my", icon: "my" },
  { label: "Shared With Me", href: "/workspaces/shared", icon: "shared" },
  { label: "Archives", href: "/workspaces/archives", icon: "archives" },
  { label: "Messages", href: "/messages", icon: "messages" },
];

const SECONDARY_NAV: NavItem[] = [
  { label: "Account", href: "/account", icon: "account" },
  { label: "Settings", href: "/settings", icon: "settings" },
];

function NavIcon({ name, active }: { name: NavItem["icon"]; active: boolean }) {
  const cls = `h-[18px] w-[18px] shrink-0 ${active ? "text-[#6D4B83]" : "text-[#756B80]"}`;
  switch (name) {
    case "dashboard":
      return <Home className={cls} aria-hidden="true" />;
    case "my":
      return <FolderKanban className={cls} aria-hidden="true" />;
    case "shared":
      return <Users className={cls} aria-hidden="true" />;
    case "archives":
      return <Archive className={cls} aria-hidden="true" />;
    case "messages":
      return <MessageSquare className={cls} aria-hidden="true" />;
    case "account":
      return <User className={cls} aria-hidden="true" />;
    case "settings":
      return <Settings className={cls} aria-hidden="true" />;
  }
}

export default function AppShell({
  activePath,
  userName,
  userEmail,
  background = "dashboard",
  topBarContent,
  children,
}: {
  activePath: string;
  userName?: string | null;
  userEmail?: string | null;
  background?: "dashboard" | "form" | "workspace";
  topBarContent?: ReactNode;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName = userName?.trim() || "Member";
  const initial = displayName.slice(0, 1).toUpperCase() || "C";

  async function handleSignOut() {
    setMobileOpen(false);
    await authClient.signOut();
    // Hard redirect avoids useRouter() so Server Component tests using renderToStaticMarkup stay compatible.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E8E0EF] px-5">
        <Logo href="/workspaces" />
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[#756B80] hover:bg-[#EEE7F6] lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-3.5 py-5">
        {/* Quick action buttons */}
        <div className="space-y-2">
          <Link
            href="/create-room"
            onClick={() => setMobileOpen(false)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6D4B83] px-3.5 py-2.5 text-sm font-semibold text-white shadow-[0_3px_10px_-2px_rgba(109,75,131,0.45)] transition-colors hover:bg-[#5A3C6E]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Room
          </Link>
          <Link
            href="/join-room"
            onClick={() => setMobileOpen(false)}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
              activePath === "/join-room"
                ? "border-[#BDA6D3] bg-[#EEE7F6] text-[#492F5B]"
                : "border-[#E8E0EF] bg-white text-[#292333] hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
            }`}
          >
            <DoorOpen className="h-4 w-4 text-[#6D4B83]" aria-hidden="true" />
            Join Room
          </Link>
        </div>

        {/* Primary navigation */}
        <nav aria-label="Workspace navigation" className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#756B80]">
            Workspace
          </p>
          {PRIMARY_NAV.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#EEE7F6] font-semibold text-[#492F5B]"
                    : "text-[#756B80] hover:bg-[#FAF7FD] hover:text-[#292333]"
                }`}
              >
                <NavIcon name={item.icon} active={active} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Secondary navigation */}
        <nav aria-label="Account navigation" className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#756B80]">
            Preferences
          </p>
          {SECONDARY_NAV.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#EEE7F6] font-semibold text-[#492F5B]"
                    : "text-[#756B80] hover:bg-[#FAF7FD] hover:text-[#292333]"
                }`}
              >
                <NavIcon name={item.icon} active={active} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Subtle brand footer tile */}
        <div
          className="mt-auto rounded-2xl border border-[#E8E0EF] p-4"
          style={{
            background:
              "linear-gradient(145deg, #FAF7FD 0%, #EEE7F6 60%, #E5D7F1 100%)",
          }}
        >
          <p className="text-xs font-bold tracking-tight text-[#492F5B]">
            Ideas Meet Here.
          </p>
          <p className="mt-1 text-[11px] leading-4 text-[#756B80]">
            Shared boards, live meetings &amp; team messaging in one calm space.
          </p>
        </div>
      </div>

      {/* Bottom user profile strip */}
      <div className="shrink-0 border-t border-[#E8E0EF] p-3">
        <div className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
          <Link
            href="/account"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-0.5 hover:opacity-85"
          >
            <span
              aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
              style={{
                background: "linear-gradient(135deg, #6D4B83 0%, #BDA6D3 100%)",
              }}
            >
              {initial}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#292333]">
                {displayName}
              </span>
              {userEmail && (
                <span className="block truncate text-[11px] text-[#756B80]">
                  {userEmail}
                </span>
              )}
            </span>
          </Link>
          <button
            type="button"
            title="Sign out"
            aria-label="Sign out"
            onClick={handleSignOut}
            className="rounded-lg p-2 text-[#756B80] transition-colors hover:bg-[#FBF1F3] hover:text-[#943449]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh w-full bg-[#F5F0FA] text-[#292333]">
      {/* Desktop persistent sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-[#E8E0EF] bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#292333]/35 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#E8E0EF] bg-white shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <AmbientBackground variant={background} />

        {/* Slim top bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E8E0EF]/80 bg-white/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#E8E0EF] bg-white p-2 text-[#292333] hover:bg-[#EEE7F6] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="lg:hidden">
              <Logo href="/workspaces" />
            </div>
            {topBarContent && (
              <div className="hidden min-w-0 flex-1 sm:block">{topBarContent}</div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/account"
              className="inline-flex items-center gap-2 rounded-full border border-[#E8E0EF] bg-white py-1 pl-1 pr-3 text-sm font-medium text-[#292333] transition-colors hover:border-[#BDA6D3] hover:bg-[#FAF7FD]"
            >
              <span
                aria-hidden="true"
                className="grid h-7 w-7 place-items-center rounded-full text-xs font-bold text-white"
                style={{
                  background: "linear-gradient(135deg, #6D4B83 0%, #BDA6D3 100%)",
                }}
              >
                {initial}
              </span>
              <span className="hidden max-w-[9rem] truncate sm:inline">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        <main className="relative flex-1 px-4 py-7 sm:px-6 sm:py-9 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
