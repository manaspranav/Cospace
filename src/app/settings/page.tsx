"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Bell,
  Lock,
  Palette,
  SlidersHorizontal,
} from "lucide-react";
import AppShell from "@/frontend/components/AppShell";
import { authClient } from "@/frontend/auth/auth-client";

type SectionId = "general" | "appearance" | "notifications" | "privacy";

const SECTIONS: { id: SectionId; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "privacy", label: "Privacy", icon: Lock },
];

export default function SettingsPage() {
  const { data: session } = authClient.useSession();
  const [section, setSection] = useState<SectionId>("general");

  // Reuses the exact localStorage key already read by Board.tsx!
  const autoSave = useSyncExternalStore(
    (changed) => {
      window.addEventListener("storage", changed);
      return () => window.removeEventListener("storage", changed);
    },
    () => localStorage.getItem("cs-autosave") !== "off",
    () => true
  );

  function toggleAutoSave() {
    localStorage.setItem("cs-autosave", autoSave ? "off" : "on");
    window.dispatchEvent(new Event("storage"));
  }

  return (
    <AppShell
      activePath="/settings"
      userName={session?.user.name}
      userEmail={session?.user.email}
      background="workspace"
    >
      <div className="mx-auto w-full max-w-5xl space-y-7">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#6D4B83]">
            Preferences
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#292333]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[#756B80]">
            Customize your CoSpace workspace behaviour and review account privacy.
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-12">
          {/* Structured vertical settings nav */}
          <nav
            aria-label="Settings sections"
            className="flex gap-1.5 overflow-x-auto pb-1 md:col-span-3 md:flex-col md:overflow-visible"
          >
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  aria-current={active ? "true" : undefined}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#EEE7F6] font-semibold text-[#492F5B]"
                      : "text-[#756B80] hover:bg-white hover:text-[#292333]"
                  }`}
                >
                  <Icon
                    size={16}
                    className={active ? "text-[#6D4B83]" : "text-[#756B80]"}
                    aria-hidden="true"
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Settings content card */}
          <section className="cs-card p-6 sm:p-8 md:col-span-9">
            {section === "general" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-[#292333]">General</h2>
                  <p className="mt-1 text-sm text-[#756B80]">
                    Workspace editing defaults saved in this browser.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-5">
                  <div>
                    <p className="text-sm font-semibold text-[#292333]">
                      Automatic whiteboard saving
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[#756B80]">
                      Automatically saves board edits to your workspace shortly
                      after you stop drawing or typing. Syncs with the board toolbar.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSave}
                    aria-label="Toggle automatic whiteboard saving"
                    onClick={toggleAutoSave}
                    className={`flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
                      autoSave
                        ? "justify-end bg-[#6D4B83]"
                        : "justify-start bg-[#D7C9E4]"
                    }`}
                  >
                    <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
                  </button>
                </div>

                <div className="rounded-2xl border border-[#E8E0EF] p-5">
                  <p className="text-sm font-semibold text-[#292333]">
                    Room defaults &amp; permissions
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#756B80]">
                    Editing rights, meeting start rules and archiving are configured
                    per room inside the room&apos;s Settings drawer.
                  </p>
                  <Link
                    href="/workspaces"
                    className="mt-3 inline-block text-xs font-semibold text-[#6D4B83] hover:text-[#492F5B]"
                  >
                    Open Dashboard →
                  </Link>
                </div>
              </div>
            )}

            {section === "appearance" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-[#292333]">Appearance</h2>
                  <p className="mt-1 text-sm text-[#756B80]">
                    CoSpace uses a calm Lavender &amp; Plum light theme across the
                    workspace.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border-2 border-[#6D4B83] bg-[#FAF7FD] p-5">
                    <div
                      className="h-20 rounded-xl border border-[#E8E0EF]"
                      style={{
                        background:
                          "linear-gradient(125deg, #FFFFFF 0%, #EEE7F6 55%, #BDA6D3 100%)",
                      }}
                    />
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#292333]">
                        Lavender &amp; Plum (Light)
                      </span>
                      <span className="rounded-full bg-[#EEE7F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#6D4B83]">
                        Active
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E8E0EF] bg-white p-5 opacity-75">
                    <div className="h-20 rounded-xl border border-[#E8E0EF] bg-[#292333]" />
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm font-medium text-[#756B80]">
                        Dark theme
                      </span>
                      <span className="rounded-full bg-[#F5F0FA] px-2.5 py-0.5 text-[11px] font-medium text-[#756B80]">
                        Not enabled
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {section === "notifications" && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-[#292333]">
                    Notifications
                  </h2>
                  <p className="mt-1 text-sm text-[#756B80]">
                    How CoSpace alerts you during active collaboration.
                  </p>
                </div>
                <div className="space-y-3 text-sm text-[#756B80]">
                  <div className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-4">
                    <p className="font-semibold text-[#292333]">
                      In-room message &amp; meeting alerts
                    </p>
                    <p className="mt-1 text-xs leading-5">
                      When a room is open, CoSpace displays live unread badges,
                      incoming message pop-ups, reaction toasts and live meeting
                      invitations right inside the workspace.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E8E0EF] p-4">
                    <p className="font-semibold text-[#292333]">
                      Browser &amp; email notifications
                    </p>
                    <p className="mt-1 text-xs leading-5">
                      External push or email digests are not enabled on this server.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {section === "privacy" && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-[#292333]">Privacy</h2>
                  <p className="mt-1 text-sm text-[#756B80]">
                    Workspace security and access controls enforced by CoSpace.
                  </p>
                </div>
                <ul className="space-y-3 text-sm text-[#756B80]">
                  <li className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-4">
                    <p className="font-semibold text-[#292333]">
                      Deny-by-default room access
                    </p>
                    <p className="mt-1 text-xs leading-5">
                      Only admitted workspace members can open rooms, read boards or
                      view messages — enforced on the server.
                    </p>
                  </li>
                  <li className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-4">
                    <p className="font-semibold text-[#292333]">
                      Private one-to-one messages
                    </p>
                    <p className="mt-1 text-xs leading-5">
                      Direct messages and shared files inside a private chat are
                      visible only to the two participants.
                    </p>
                  </li>
                </ul>
                <div className="pt-2">
                  <Link
                    href="/account"
                    className="inline-flex rounded-xl border border-[#E8E0EF] bg-white px-4 py-2 text-sm font-medium text-[#292333] hover:bg-[#EEE7F6]"
                  >
                    Manage account &amp; sign out →
                  </Link>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
