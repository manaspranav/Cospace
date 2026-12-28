import { isDeepStrictEqual } from "node:util";
import type { Editors } from "@/shared/domain/board-types";

export type { Editors };

type Item = { id: string };

// New or changed objects get the editor's name. Untouched ones keep what they
// had, and deleted ones drop out.
export function stampEditors(before: Item[], after: Item[], editors: Editors, name: string, at: string): Editors {
  const old = new Map(before.map((item) => [item.id, item]));
  const next: [string, Editors[string]][] = [];
  for (const item of after) {
    if (!isDeepStrictEqual(old.get(item.id), item)) next.push([item.id, { name, at }]);
    else if (Object.hasOwn(editors, item.id)) next.push([item.id, editors[item.id]]);
  }
  return Object.fromEntries(next);
}
