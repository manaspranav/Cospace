type Item = { id: string; groupId?: string };

// The chosen IDs, plus everything grouped with any of them.
export function withGroups(items: Item[], ids: string[]): string[] {
  const chosen = items.filter((item) => ids.includes(item.id));
  const groups = new Set(chosen.map((item) => item.groupId).filter(Boolean));
  return items
    .filter((item) => ids.includes(item.id) || (item.groupId !== undefined && groups.has(item.groupId)))
    .map((item) => item.id);
}

// Copies with new IDs. Copied groups stay grouped, but separately from the originals.
export function cloneAll<T extends Item>(items: T[], newId: () => string): T[] {
  const groups = new Map<string, string>();
  return items.map((item) => {
    const copy = { ...item, id: newId() };
    if (item.groupId) {
      if (!groups.has(item.groupId)) groups.set(item.groupId, newId());
      copy.groupId = groups.get(item.groupId);
    }
    return copy;
  });
}
