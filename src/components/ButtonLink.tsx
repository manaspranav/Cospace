import Link from "next/link";
import type { ReactNode } from "react";

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6FE8] active:translate-y-px";

const sizes = {
  sm: "px-3.5 py-2 text-sm",
  md: "px-5 py-2.5 text-sm",
  lg: "px-6 py-3 text-[15px]",
};

const variants = {
  primary:
    "bg-[#4F6FE8] text-white shadow-[0_2px_10px_-2px_rgba(79,111,232,0.48)] hover:bg-[#3E5DD4] hover:shadow-[0_6px_16px_-4px_rgba(79,111,232,0.52)]",
  secondary:
    "border border-[#E7E9F1] bg-white text-[#171A35] shadow-[0_1px_2px_rgba(23,26,53,0.04)] hover:border-[#CFD7F6] hover:bg-[#F7F9FF]",
  ghost:
    "text-[#687086] hover:bg-[#F2F4FA] hover:text-[#171A35]",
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
