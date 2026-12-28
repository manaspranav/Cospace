import Link from "next/link";

export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2.5 font-semibold text-[#171A35] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F6FE8] rounded-lg"
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 items-center justify-center rounded-[10px] text-sm font-bold text-white shadow-[0_2px_8px_-1px_rgba(79,111,232,0.45)] transition-transform duration-150 group-hover:scale-[1.03]"
        style={{
          background: "linear-gradient(135deg, #4F6FE8 0%, #6D80F0 65%, #A69AEF 100%)",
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
      <span className="text-[17px] font-bold tracking-[-0.025em] text-[#171A35]">
        CoSpace
      </span>
    </Link>
  );
}
