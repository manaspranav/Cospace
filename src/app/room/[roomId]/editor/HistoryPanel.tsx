import type { Editors } from "@/lib/board-editors";
import type { BoardElement } from "@/lib/validation/board";

const KIND = { rect: "shape", path: "line", text: "text", image: "image" };

// Objects saved together share a name and time, so they make one entry.
export default function HistoryPanel({ elements, editors, onPick }: { elements: BoardElement[]; editors: Editors; onPick: (ids: string[]) => void }) {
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
    <aside aria-label="Edit history" className="absolute bottom-20 right-3 top-20 z-[2] flex w-64 flex-col rounded-xl border border-[#e4e1d8] bg-white shadow-xl">
      <div className="border-b border-[#e4e1d8] p-3">
        <h2 className="text-sm font-semibold">Edit history</h2>
        <p className="text-xs text-slate-500">Latest change to each object. Deleted objects and older versions are not kept.</p>
      </div>
      <ul className="overflow-y-auto p-2">
        {list.map((entry) => (
          <li key={`${entry.at} ${entry.name}`}>
            <button type="button" onClick={() => onPick(entry.items.map((item) => item.id))} className="cs-btn w-full px-2 py-2 text-left">
              <span className="block text-sm font-semibold">{entry.name}</span>
              <span className="block text-xs">{entry.items.length === 1 ? `Edited a ${KIND[entry.items[0].type]}` : `Edited ${entry.items.length} objects`}</span>
              <span className="block text-xs text-slate-500">{new Date(entry.at).toLocaleString()}</span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="p-2 text-sm">No edits recorded yet. Change something and it will appear here.</li>}
      </ul>
    </aside>
  );
}
