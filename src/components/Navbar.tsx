"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, User, X } from "lucide-react";
import Logo from "./Logo";
import ButtonLink from "./ButtonLink";
import { authClient } from "@/lib/auth-client";

const publicLinks = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/#features" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();

  const initial = session?.user.name?.trim().slice(0, 1).toUpperCase() || "U";

  async function handleSignOut() {
    setOpen(false);
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  const navLinkClass = (href: string) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href.split("#")[0]) && !href.includes("#");
    return `rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
      active
        ? "bg-[#EAF0FF] text-[#3E5DD4]"
        : "text-[#687086] hover:bg-[#F2F4FA] hover:text-[#171A35]"
    }`;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7E9F1]/80 bg-white/80 backdrop-blur-md">
      <nav
        className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6"
        aria-label="Main"
      >
        <div className="flex items-center gap-6">
          <Logo href={session ? "/workspaces" : "/"} />

          <div className="hidden items-center gap-1 md:flex">
            {!isPending && session ? (
              <>
                <Link href="/workspaces" className={navLinkClass("/workspaces")}>
                  Workspaces
                </Link>
                <Link href="/join-room" className={navLinkClass("/join-room")}>
                  Join Room
                </Link>
                <Link href="/account" className={navLinkClass("/account")}>
                  Account
                </Link>
              </>
            ) : (
              publicLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className={navLinkClass(link.href)}
                >
                  {link.label}
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {!isPending &&
            (session ? (
              <>
                <Link
                  href="/account"
                  className="inline-flex items-center gap-2 rounded-full border border-[#E7E9F1] bg-white py-1 pl-1 pr-3 text-sm font-medium text-[#171A35] transition-colors hover:border-[#CFD7F6] hover:bg-[#F7F9FF]"
                >
                  <span
                    aria-hidden="true"
                    className="grid h-7 w-7 place-items-center rounded-full bg-[#EAF0FF] text-xs font-semibold text-[#4F6FE8]"
                  >
                    {initial}
                  </span>
                  <span className="max-w-[10rem] truncate">{session.user.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#687086] transition-colors hover:bg-[#F2F4FA] hover:text-[#171A35]"
                >
                  <LogOut size={15} aria-hidden="true" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/join-room"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#687086] transition-colors hover:bg-[#F2F4FA] hover:text-[#171A35]"
                >
                  Join Room
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#171A35] transition-colors hover:bg-[#F2F4FA]"
                >
                  Log in
                </Link>
              </>
            ))}
          <ButtonLink href="/create-room" size="sm">
            Create Room
          </ButtonLink>
        </div>

        <button
          type="button"
          className="rounded-xl border border-[#E7E9F1] bg-white p-2 text-[#171A35] transition-colors hover:bg-[#F2F4FA] md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-[#E7E9F1] bg-white/95 px-4 py-4 backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-1.5">
            {!isPending && session ? (
              <>
                <Link
                  href="/workspaces"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#171A35] hover:bg-[#F2F4FA]"
                >
                  Workspaces
                </Link>
                <Link
                  href="/join-room"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#171A35] hover:bg-[#F2F4FA]"
                >
                  Join Room
                </Link>
                <Link
                  href="/account"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-[#171A35] hover:bg-[#F2F4FA]"
                >
                  <User size={16} className="text-[#4F6FE8]" aria-hidden="true" />
                  <span className="truncate">{session.user.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#687086] hover:bg-[#F2F4FA] hover:text-[#171A35]"
                >
                  <LogOut size={16} aria-hidden="true" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                {publicLinks.map((link) => (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#171A35] hover:bg-[#F2F4FA]"
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  href="/join-room"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#171A35] hover:bg-[#F2F4FA]"
                >
                  Join Room
                </Link>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#171A35] hover:bg-[#F2F4FA]"
                >
                  Log in
                </Link>
              </>
            )}
            <div className="pt-2">
              <ButtonLink href="/create-room" className="w-full">
                Create Room
              </ButtonLink>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
