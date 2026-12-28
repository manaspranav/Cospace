"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import Logo from "./Logo";
import ButtonLink from "./ButtonLink";
import { authClient } from "@/frontend/auth/auth-client";

const links = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/#features" },
  { label: "About", href: "/#how-it-works" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  async function handleSignOut() {
    setOpen(false);
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E0EF]/85 bg-white/90 backdrop-blur-md">
      <nav
        className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6"
        aria-label="Main"
      >
        <div className="flex items-center gap-8">
          <Logo href={session ? "/workspaces" : "/"} />

          <div className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          {!isPending && session ? (
            <>
              <ButtonLink href="/workspaces" variant="soft" size="sm">
                Dashboard
              </ButtonLink>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
              >
                <LogOut size={15} aria-hidden="true" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-[#292333] transition-colors hover:bg-[#EEE7F6]"
              >
                Log in
              </Link>
              <ButtonLink href="/sign-up" size="sm">
                Get Started
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-xl border border-[#E8E0EF] bg-white p-2 text-[#292333] transition-colors hover:bg-[#EEE7F6] md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-[#E8E0EF] bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1.5">
            {links.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#292333] hover:bg-[#EEE7F6]"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-[#E8E0EF] pt-3">
              {!isPending && session ? (
                <>
                  <ButtonLink href="/workspaces" className="w-full">
                    Open Dashboard
                  </ButtonLink>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E8E0EF] px-4 py-2.5 text-sm font-medium text-[#756B80] hover:bg-[#EEE7F6] hover:text-[#292333]"
                  >
                    <LogOut size={16} aria-hidden="true" />
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <ButtonLink href="/login" variant="secondary" className="w-full">
                    Log in
                  </ButtonLink>
                  <ButtonLink href="/sign-up" className="w-full">
                    Get Started
                  </ButtonLink>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
