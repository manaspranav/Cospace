import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CoSpace — Ideas Meet Here.",
  description:
    "A calm, collaborative workspace for teams and students to plan, draw, meet and share ideas in real time.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${figtree.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-[#F7F8FC] text-[#171A35] selection:bg-[#EAF0FF] selection:text-[#171A35]">
        <Navbar />
        <div className="relative flex flex-1 flex-col">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
