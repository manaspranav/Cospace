import "@/backend/security/server-only";
import { isDeepStrictEqual } from "node:util";
import type { EditorEntry, Editors } from "@/shared/domain/board-types";

export type { Editors };

type Item = { id: string };

// New or changed objects are attributed to the editor's stable userId (when
// available) plus their display name. Untouched objects keep their existing
// attribution, and deleted ones drop out.
export function stampEditors(
  before: Item[],
  after: Item[],
  editors: Editors,
  name: string,
  at: string,
  userId?: string
): Editors {
  const old = new Map(before.map((item) => [item.id, item]));
  const next: [string, EditorEntry][] = [];
  const stamped: EditorEntry = userId ? { userId, name, at } : { name, at };
  for (const item of after) {
    if (!isDeepStrictEqual(old.get(item.id), item)) next.push([item.id, stamped]);
    else if (Object.hasOwn(editors, item.id)) next.push([item.id, editors[item.id]]);
  }
  return Object.fromEntries(next);
}
