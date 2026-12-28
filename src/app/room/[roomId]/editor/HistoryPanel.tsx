import type { Editors } from "@/lib/board-editors";
import type { BoardElement } from "@/lib/validation/board";

const KIND = { rect: "shape", path: "line", text: "text", image: "image" };

// Objects saved together share a name and time, so they make one entry.
export default function HistoryPanel({
  elements,
  editors,
  onPick,
}: {
  elements: BoardElement[];
  editors: Editors;
  onPick: (ids: string[]) => void;
}) {
  const entries = new Map<string, { name: string; at: string; items: BoardElement[] }>();
  for (const item of elements) {
    const by = editors[item.id];
    if (!by) continue;
    const key = `${by.at} ${by.name}`;
    const entry = entries.get(key) ?? { ...by, items: [] };
    entry.items.push(item);
    entries.set(key, entry);
  }
  const list = [...entries.values()].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <aside
      aria-label="Edit history"
      className="absolute bottom-20 right-3 top-3 z-[2] flex w-68 max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#E7E9F1] bg-white shadow-[0_20px_48px_-16px_rgba(23,26,53,0.18)]"
    >
      <div className="border-b border-[#E7E9F1] p-3.5">
        <h2 className="text-sm font-semibold text-[#171A35]">Edit history</h2>
        <p className="mt-0.5 text-xs leading-4 text-[#687086]">
          Latest change to each object. Deleted objects and older versions are not kept.
        </p>
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto p-2">
        {list.map((entry) => (
          <li key={`${entry.at} ${entry.name}`}>
            <button
              type="button"
              onClick={() => onPick(entry.items.map((item) => item.id))}
              className="flex w-full flex-col rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#EAF0FF]"
            >
              <span className="text-sm font-semibold text-[#171A35]">
                {entry.name}
              </span>
              <span className="text-xs text-[#3E5DD4]">
                {entry.items.length === 1
                  ? `Edited a ${KIND[entry.items[0].type]}`
                  : `Edited ${entry.items.length} objects`}
              </span>
              <span className="mt-0.5 text-[11px] text-[#687086]">
                {new Date(entry.at).toLocaleString()}
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 && (
          <li className="p-3 text-sm text-[#687086]">
            No edits recorded yet. Change something and it will appear here.
          </li>
        )}
      </ul>
    </aside>
  );
}
