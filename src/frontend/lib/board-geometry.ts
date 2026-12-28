import type { BoardElement } from "@/shared/validation/board";

export type Point = [number, number];
export type Box = { x: number; y: number; w: number; h: number };

export const center = (box: Box): Point => [box.x + box.w / 2, box.y + box.h / 2];

// Turns a point around another one by some degrees.
export function rotatePoint([x, y]: Point, [cx, cy]: Point, degrees: number): Point {
  const a = (degrees * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
}

// The smallest upright box around an element, before rotation.
export function boundsOf(element: BoardElement): Box {
  if (element.type === "rect" || element.type === "image" || element.type === "chart") {
    return { x: element.x, y: element.y, w: element.w, h: element.h };
  }
  if (element.type === "text") {
    const w = element.w ?? Math.max(element.text.length * element.size * 0.55, 20);
    return { x: element.x, y: element.y - element.size, w, h: element.size * 1.25 };
  }
  const xs = element.points.map((p) => p[0]);
  const ys = element.points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

// A copy of the element stretched from one box into another.
export function fitTo(element: BoardElement, from: Box, to: Box): BoardElement {
  if (element.type === "rect" || element.type === "image") return { ...element, ...to };
  if (element.type === "chart") {
    return { ...element, x: to.x, y: to.y, w: Math.max(to.w, 120), h: Math.max(to.h, 100) };
  }
  const sx = from.w ? to.w / from.w : 1;
  const sy = from.h ? to.h / from.h : 1;
  if (element.type === "text") {
    const size = Math.min(Math.max(Math.round(element.size * sy), 8), 200);
    return { ...element, x: to.x, y: to.y + size, size, ...(element.w ? { w: Math.max(to.w, 20) } : {}) };
  }
  return {
    ...element,
    points: element.points.map(([x, y]): Point => [
      to.x + (x - from.x) * sx,
      to.y + (y - from.y) * sy,
    ]),
  };
}

// The new box after dragging a corner ("nw", "ne", "sw" or "se") to `pointer`.
// The opposite corner stays where it is on screen, even if the object is rotated.
export function resizeBox(box: Box, corner: string, pointer: Point, rotation: number): Box {
  const middle = center(box);
  const [px, py] = rotatePoint(pointer, middle, -rotation);
  const fixedX = corner.includes("w") ? box.x + box.w : box.x;
  const fixedY = corner.includes("n") ? box.y + box.h : box.y;
  const w = Math.max(Math.abs(px - fixedX), 8);
  const h = Math.max(Math.abs(py - fixedY), 8);
  const x = corner.includes("w") ? fixedX - w : fixedX;
  const y = corner.includes("n") ? fixedY - h : fixedY;
  const [cx, cy] = rotatePoint([x + w / 2, y + h / 2], middle, rotation);
  return { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w: Math.round(w), h: Math.round(h) };
}
