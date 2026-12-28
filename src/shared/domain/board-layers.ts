// Each object stores its own layer number, `z`. Higher numbers are drawn on top.
// (Relying on list order would lose changes when two people edit at once.)
type Layered = { z?: number };

// Objects with the same number keep their list order, so old boards look as before.
export function inLayerOrder<T extends Layered>(elements: T[]): T[] {
  return [...elements].sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
}

// The number that puts an object above everything else.
export function topLayer(elements: Layered[]): number {
  return elements.reduce((top, element) => Math.max(top, element.z ?? 0), 0) + 1;
}

// The number that puts an object below everything else.
export function bottomLayer(elements: Layered[]): number {
  return elements.reduce((bottom, element) => Math.min(bottom, element.z ?? 0), 0) - 1;
}