// Deterministic soft Lavender & Plum abstract cover bands for workspace cards.
// Pure CSS gradients and soft geometric curves — no cartoons, no fake screenshots.
const PALETTES = [
  "linear-gradient(125deg, #6D4B83 0%, #9E82B8 55%, #DFD1EC 100%)",
  "linear-gradient(135deg, #8E6FA8 0%, #BDA6D3 52%, #F1E9F8 100%)",
  "linear-gradient(115deg, #563969 0%, #7D5B94 50%, #C6B1D9 100%)",
  "linear-gradient(140deg, #BDA6D3 0%, #86689E 52%, #5D3E72 100%)",
  "linear-gradient(120deg, #7A5892 0%, #B498CB 60%, #EEE7F6 100%)",
];

function hashString(input: string) {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export default function WorkspaceCover({
  seed,
  label,
  className = "h-24",
}: {
  seed: string;
  label: string;
  className?: string;
}) {
  const index = hashString(seed) % PALETTES.length;
  const gradient = PALETTES[index];
  const initial = label.trim().slice(0, 1).toUpperCase() || "W";

  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden ${className}`}
      style={{ background: gradient }}
    >
      <svg
        viewBox="0 0 320 120"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-55"
      >
        <path
          d={
            index % 2 === 0
              ? "M-20 88 C 60 32, 160 112, 260 44 C 295 20, 320 18, 340 22 L 340 130 L -20 130 Z"
              : "M-20 40 C 70 102, 180 12, 280 78 C 308 96, 328 96, 340 90 L 340 130 L -20 130 Z"
          }
          fill="#FFFFFF"
          fillOpacity="0.22"
        />
        <path
          d={
            index % 2 === 0
              ? "M-20 74 C 65 18, 165 98, 265 30 C 300 6, 322 4, 340 8"
              : "M-20 26 C 72 88, 182 -2, 282 64 C 310 82, 328 82, 340 76"
          }
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
      </svg>
      <span className="relative flex h-full items-end p-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/90 text-sm font-bold text-[#6D4B83] shadow-[0_2px_8px_rgba(41,35,51,0.12)]">
          {initial}
        </span>
      </span>
    </div>
  );
}
