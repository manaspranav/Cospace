import Link from "next/link";

// Always displays both the CoSpace icon mark AND visible CoSpace text.
export default function Logo({
  href = "/",
  className = "",
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`group inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg opacity-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6D4B83] ${className}`}
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-white shadow-[0_3px_10px_-2px_rgba(109,75,131,0.45)] transition-transform duration-150 group-hover:scale-[1.03]"
        style={{
          background: "linear-gradient(135deg, #6D4B83 0%, #8C6AA6 65%, #BDA6D3 100%)",
        }}
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
          <path
            d="M16.5 7.9a5.8 5.8 0 1 0 0 8.2"
            stroke="white"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="17.2" cy="12" r="2" fill="white" fillOpacity="0.92" />
        </svg>
      </span>
      <span className="inline-block text-[17px] font-bold tracking-[-0.025em] text-[#292333] opacity-100">
        CoSpace
      </span>
    </Link>
  );
}
