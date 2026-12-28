import Link from "next/link";
import type { ReactNode } from "react";

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "soft" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D4B83] active:translate-y-px";

const sizes = {
  sm: "px-3.5 py-2 text-sm",
  md: "px-5 py-2.5 text-sm",
  lg: "px-6 py-3 text-[15px]",
};

const variants = {
  primary:
    "bg-[#6D4B83] text-white shadow-[0_3px_12px_-2px_rgba(109,75,131,0.45)] hover:bg-[#5A3C6E] hover:shadow-[0_6px_18px_-4px_rgba(109,75,131,0.52)]",
  secondary:
    "border border-[#E8E0EF] bg-white text-[#292333] shadow-[0_1px_2px_rgba(41,35,51,0.04)] hover:border-[#BDA6D3] hover:bg-[#FAF7FD]",
  soft:
    "bg-[#EEE7F6] text-[#492F5B] hover:bg-[#E4D8F0]",
  ghost:
    "text-[#756B80] hover:bg-[#EEE7F6] hover:text-[#292333]",
};

export default function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  className = "",
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}
