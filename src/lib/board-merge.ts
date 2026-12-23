// Takes what changed between `base` and `mine` and applies it on top of `theirs`.
// Unchanged elements must be the same objects in `base` and `mine`.
export function mergeChanges<T extends { id: string }>(base: T[], mine: T[], theirs: T[]): T[] {
  const before = new Map(base.map((item) => [item.id, item]));
  const after = new Map(mine.map((item) => [item.id, item]));
  const result: T[] = [];

  for (const item of theirs) {
    const old = before.get(item.id);
    const now = after.get(item.id);
    if (old && !now) continue; // I removed it
    result.push(now && now !== old ? now : item); // my edit wins, else keep theirs
  }

  // Add what is new on my side.
  const present = new Set(theirs.map((item) => item.id));
  for (const item of mine) {
    if (!before.has(item.id) && !present.has(item.id)) result.push(item);
  }
  return result;
}