import type { Box } from "@/frontend/lib/board-geometry";

export type Guides = { x?: number; y?: number };

// The smallest upright box around several boxes.
export function around(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
}

// The closest match between the edges and middle of one side and those of other objects.
function nearest(mine: number[], theirs: number[], reach: number) {
  let best: { shift: number; line: number } | undefined;
  for (const from of mine) {
    for (const line of theirs) {
      const shift = line - from;
      if (Math.abs(shift) <= reach && (!best || Math.abs(shift) < Math.abs(best.shift))) {
        best = { shift, line };
      }
    }
  }
  return best;
}

// How much further to nudge a moving box so that it lines up, and where to draw the guides.
export function snap(moving: Box, others: Box[], reach: number) {
  const across = (b: Box) => [b.x, b.x + b.w / 2, b.x + b.w];
  const down = (b: Box) => [b.y, b.y + b.h / 2, b.y + b.h];
  const x = nearest(across(moving), others.flatMap(across), reach);
  const y = nearest(down(moving), others.flatMap(down), reach);
  return { dx: x?.shift ?? 0, dy: y?.shift ?? 0, guides: { x: x?.line, y: y?.line } as Guides };
}
