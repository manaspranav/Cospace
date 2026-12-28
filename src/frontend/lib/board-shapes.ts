import type { Box } from "@/frontend/lib/board-geometry";
import type { BoardElement } from "@/shared/validation/board";

export type ShapeName = NonNullable<Extract<BoardElement, { type: "rect" }>["shape"]>;

// The shapes offered in the toolbar. Sticky notes arrive with text editing.
export const SHAPES: { id: ShapeName; label: string }[] = [
  { id: "rectangle", label: "Rectangle" },
  { id: "rounded", label: "Rounded" },
  { id: "ellipse", label: "Ellipse" },
  { id: "triangle", label: "Triangle" },
  { id: "diamond", label: "Diamond" },
  { id: "star", label: "Star" },
  { id: "speech", label: "Speech bubble" },
  { id: "pill", label: "Pill" },
  { id: "parallelogram", label: "Parallelogram" },
];

// The outline of a shape, stretched to fill its box, as SVG path data.
export function shapePath(shape: ShapeName, box: Box): string {
  const { x, y } = box;
  const w = Math.max(box.w, 0);
  const h = Math.max(box.h, 0);
  // A point given as a fraction of the box: (0, 0) is top left, (1, 1) bottom right.
  const at = (fx: number, fy: number) => `${x + fx * w} ${y + fy * h}`;
  const polygon = (points: [number, number][]) =>
    `M ${points.map(([fx, fy]) => at(fx, fy)).join(" L ")} Z`;

  switch (shape) {
    case "ellipse": {
      const arc = `A ${w / 2} ${h / 2} 0 1 0`;
      return `M ${at(0, 0.5)} ${arc} ${at(1, 0.5)} ${arc} ${at(0, 0.5)} Z`;
    }
    case "rounded": {
      const r = Math.min(16, w / 2, h / 2);
      return (
        `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} ` +
        `V ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} ` +
        `H ${x + r} Q ${x} ${y + h} ${x} ${y + h - r} ` +
        `V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`
      );
    }
    case "pill": {
      const r = Math.min(w, h) / 2;
      const corner = (cx: number, cy: number) => `A ${r} ${r} 0 0 1 ${cx} ${cy}`;
      return (
        `M ${x + r} ${y} H ${x + w - r} ${corner(x + w, y + r)} V ${y + h - r} ${corner(x + w - r, y + h)} ` +
        `H ${x + r} ${corner(x, y + h - r)} V ${y + r} ${corner(x + r, y)} Z`
      );
    }
    case "parallelogram":
      return polygon([[0.2, 0], [1, 0], [0.8, 1], [0, 1]]);
    case "triangle":
      return polygon([[0.5, 0], [1, 1], [0, 1]]);
    case "diamond":
      return polygon([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]);
    case "star":
      return polygon([
        [0.5, 0], [0.62, 0.36], [1, 0.38], [0.7, 0.61], [0.81, 1],
        [0.5, 0.77], [0.19, 1], [0.3, 0.61], [0, 0.38], [0.38, 0.36],
      ]);
    case "speech":
      return polygon([[0, 0], [1, 0], [1, 0.75], [0.4, 0.75], [0.15, 1], [0.2, 0.75], [0, 0.75]]);
    default:
      // Rectangles and sticky notes.
      return polygon([[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
}