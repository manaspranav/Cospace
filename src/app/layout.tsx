import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import SiteChrome from "@/frontend/components/SiteChrome";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CoSpace — Ideas Meet Here.",
  description:
    "A calm, collaborative workspace for students and teams to brainstorm, draw, meet and share ideas in real time.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${figtree.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-[#F5F0FA] text-[#292333] selection:bg-[#EEE7F6] selection:text-[#292333]">
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
