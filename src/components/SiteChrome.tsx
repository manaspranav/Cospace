"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";

const APP_PREFIXES = [
  "/workspaces",
  "/create-room",
  "/join-room",
  "/messages",
  "/settings",
  "/account",
  "/room/",
];

// Renders the public marketing Navbar and Footer only on public pages.
// Signed-in app routes use AppShell (with its own sidebar), and RoomPage
// uses its own distraction-free whiteboard header.
export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAppRoute = APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
  );

  if (isAppRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <div className="relative flex flex-1 flex-col">{children}</div>
      <Footer />
    </>
  );
}
