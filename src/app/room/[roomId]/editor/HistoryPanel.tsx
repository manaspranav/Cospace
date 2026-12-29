import type { Editors } from "@/shared/domain/board-types";
import type { BoardElement } from "@/shared/validation/board";

const KIND = { rect: "shape", path: "line", text: "text", image: "image", chart: "chart" };

// Objects saved together by the same user share an identity and time.
export default function HistoryPanel({
  elements,
  editors,
  onPick,
}: {
  elements: BoardElement[];
  editors: Editors;
  onPick: (ids: string[]) => void;
}) {
  const entries = new Map<
    string,
    { key: string; name: string; userId?: string; isOwner?: boolean; at: string; items: BoardElement[] }
  >();
  const identitiesByName = new Map<string, Set<string>>();

  for (const item of elements) {
    const by = editors[item.id];
    if (!by) continue;
    const identity = by.userId ?? by.name;
    const namesSet = identitiesByName.get(by.name) ?? new Set<string>();
    namesSet.add(identity);
    identitiesByName.set(by.name, namesSet);

    const key = `${by.at} ${identity}`;
    const entry = entries.get(key) ?? { key, ...by, items: [] };
    entry.items.push(item);
    entries.set(key, entry);
  }
  const list = [...entries.values()].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <aside
      aria-label="Edit history"
      className="absolute bottom-20 right-3 top-3 z-[2] flex w-68 max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#E8E0EF] bg-white shadow-[0_20px_48px_-16px_rgba(41,35,51,0.18)]"
    >
      <div className="border-b border-[#E8E0EF] p-3.5">
        <h2 className="text-sm font-semibold text-[#292333]">Edit history</h2>
        <p className="mt-0.5 text-xs leading-4 text-[#756B80]">
          Latest change to each object. Deleted objects and older versions are not kept.
        </p>
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto p-2">
        {list.map((entry) => {
          const isDuplicateName = (identitiesByName.get(entry.name)?.size ?? 0) > 1;
          return (
            <li key={entry.key}>
              <button
                type="button"
                onClick={() => onPick(entry.items.map((item) => item.id))}
                className="flex w-full flex-col rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#EEE7F6]"
              >
                <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[#292333]">
                  <span className="truncate">{entry.name}</span>
                  {entry.isOwner && (
                    <span className="rounded-full bg-[#EEE7F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#5A3C6E]">
                      Owner
                    </span>
                  )}
                  {isDuplicateName && entry.userId && (
                    <span className="rounded bg-[#F5F0FA] px-1 py-0.5 font-mono text-[10px] font-medium text-[#756B80]">
                      #{entry.userId.slice(-6)}
                    </span>
                  )}
                </span>
                <span className="text-xs text-[#5A3C6E]">
                  {entry.items.length === 1
                    ? `Edited a ${KIND[entry.items[0].type]}`
                    : `Edited ${entry.items.length} objects`}
                </span>
                <span className="mt-0.5 text-[11px] text-[#756B80]">
                  {new Date(entry.at).toLocaleString()}
                </span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && (
          <li className="p-3 text-sm text-[#756B80]">
            No edits recorded yet. Change something and it will appear here.
          </li>
        )}
      </ul>
    </aside>
  );
}
