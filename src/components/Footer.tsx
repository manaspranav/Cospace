import Link from "next/link";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="border-t border-[#E7E9F1] bg-white/85 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-8 sm:flex-row sm:px-6">
        <div className="flex flex-col items-center gap-1.5 sm:items-start">
          <Logo />
          <p className="text-sm text-[#687086]">Ideas Meet Here.</p>
        </div>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-[#687086]"
        >
          <Link href="/workspaces" className="transition-colors hover:text-[#171A35]">
            Workspaces
          </Link>
          <Link href="/create-room" className="transition-colors hover:text-[#171A35]">
            Create Room
          </Link>
          <Link href="/join-room" className="transition-colors hover:text-[#171A35]">
            Join Room
          </Link>
          <Link href="/account" className="transition-colors hover:text-[#171A35]">
            Account
          </Link>
        </nav>

        <p className="text-xs text-[#687086]">
          © {new Date().getFullYear()} CoSpace. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
