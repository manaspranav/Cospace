import Link from "next/link";

// Shown for any missing page, including rooms that are archived or not yours.
export default function NotFound() {
  return (
    <main className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#f7f7f8] bg-[radial-gradient(#d9d5c9_1px,transparent_1px)] bg-[size:22px_22px] p-6 text-center text-[#17132e]">
      <div className="w-full max-w-md">
        {/* An empty board with one note left behind. */}
        <svg aria-hidden viewBox="0 0 320 200" className="mx-auto w-full max-w-xs">
          <rect x="20" y="20" width="280" height="160" rx="16" fill="#fff" stroke="#e9e9ee" strokeWidth="2" />
          <rect x="48" y="48" width="130" height="78" rx="10" fill="none" stroke="#17132e" strokeWidth="2.5" strokeDasharray="7 7" />
          <path d="M60 152c30-18 52 14 86-4" fill="none" stroke="#ff7a7a" strokeWidth="3" strokeLinecap="round" />
          <g transform="rotate(7 232 104)">
            <rect x="192" y="66" width="80" height="80" rx="6" fill="#efeff3" />
            <circle cx="218" cy="95" r="4" fill="#17132e" />
            <circle cx="246" cy="95" r="4" fill="#17132e" />
            <path d="M218 124q14-12 28 0" fill="none" stroke="#17132e" strokeWidth="3" strokeLinecap="round" />
          </g>
        </svg>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">This page doesn’t exist</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm text-slate-600">
          The room may have been archived, the link may be wrong, or you may no longer have access.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/workspaces" className="rounded-lg bg-[#17132e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2d2852]">Back to my workspaces</Link>
          <Link href="/" className="rounded-lg border border-[#e9e9ee] bg-white px-5 py-2.5 text-sm font-semibold hover:bg-[#fafafb]">Go to home page</Link>
        </div>
      </div>
    </main>
  );
}
