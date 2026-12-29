import { useState } from "react";

const COLORS = ["#6D4B83", "#8C6AA6", "#5A3C6E", "#756B80", "#9D7FB8", "#292333"];

// The same identity always gets the same colour (uses userId when available so
// two people sharing a display name stay visually distinct).
function colorFor(identity: string) {
  let sum = 0;
  for (const letter of identity) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;
  return COLORS[sum % COLORS.length];
}

// A small pointer and initial. The full name appears on hover, or stays after a
// click. `unit` is one screen pixel, so the size is the same at every zoom.
export default function EditorTag({
  name,
  userId,
  isOwner,
  x,
  y,
  unit,
}: {
  name: string;
  userId?: string;
  isOwner?: boolean;
  x: number;
  y: number;
  unit: number;
}) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const color = colorFor(userId ?? name);
  const label = isOwner ? `${name} (Owner)` : name;
  const short = label.length > 24 ? `${label.slice(0, 23)}…` : label;

  return (
    <g
      transform={`translate(${x} ${y}) scale(${unit})`}
      className="cursor-pointer"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      // Keeps the click from starting a drag or clearing the selection.
      onPointerDown={(e) => {
        e.stopPropagation();
        setPinned(!pinned);
      }}
    >
      <path d="M0 0 L11 -4 L4 -11 Z" fill={color} />
      <circle cx={14} cy={-14} r={9} fill={color} stroke="#fff" strokeWidth={1.5} />
      <text x={14} y={-10.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff">{[...name][0]?.toUpperCase()}</text>
      <g className={`transition-opacity duration-150 ${hover || pinned ? "opacity-100" : "opacity-0"}`} pointerEvents="none">
        <rect x={26} y={-24} width={short.length * 6.6 + 14} height={20} rx={6} fill="#fff" stroke={color} />
        <text x={33} y={-10} fontSize={11} fontWeight={600} fill="#292333">{short}</text>
      </g>
    </g>
  );
}
