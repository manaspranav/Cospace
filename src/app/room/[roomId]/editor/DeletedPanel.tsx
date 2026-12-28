"use client";

import { useEffect, useState } from "react";
import { boundsOf } from "@/lib/board-geometry";
import type { BoardElement } from "@/lib/validation/board";
import Shape from "./Shape";

type Item = { id: string; element: BoardElement; by: string; at: string };

export default function DeletedPanel({ roomId, canRestore, onRestore, onClose }: {
  roomId: string;
  canRestore: boolean;
  onRestore: (element: BoardElement) => void;
  onClose: () => void;
}) {
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    let stopped = false;
    async function load() {
      const res = await fetch(`/api/rooms/${roomId}/deleted`).catch(() => null);
      if (res?.ok && !stopped) setItems((await res.json()).deleted);
    }
    load();
    const timer = setInterval(load, 4000);
    return () => { stopped = true; clearInterval(timer); };
  }, [roomId]);

  return (
    <aside aria-label="Deleted items" className="absolute bottom-3 right-3 top-3 z-[5] flex w-72 max-w-[calc(100%-1.5rem)] flex-col rounded-2xl border border-[#e9e9ee] bg-white shadow-2xl">
      <header className="flex items-center justify-between border-b border-[#e9e9ee] px-4 py-3">
        <h2 className="text-sm font-semibold">Deleted items</h2>
        <button type="button" onClick={onClose} className="text-sm">Close</button>
      </header>
      <ul className="flex-1 space-y-2 overflow-y-auto p-3">
        {!items && <li className="text-sm text-slate-600">Loading…</li>}
        {items?.length === 0 && <li className="text-sm text-slate-600">Nothing has been deleted.</li>}
        {items?.map(({ id, element, by, at }) => {
          const box = boundsOf(element);
          return (
            <li key={id} className="rounded-xl border border-[#e9e9ee] p-2">
              <svg aria-hidden viewBox={`${box.x - 8} ${box.y - 8} ${box.w + 16} ${box.h + 16}`} className="h-20 w-full rounded-lg bg-[#f7f7f8]">
                <Shape roomId={roomId} element={element} />
              </svg>
              <p className="mt-1 text-xs"><span className="font-semibold">{by}</span> deleted this</p>
              <p className="text-xs text-slate-500" suppressHydrationWarning>{new Date(at).toLocaleString()}</p>
              {canRestore && (
                <button type="button" onClick={() => onRestore(element)} className="mt-1 text-xs font-semibold underline">Restore</button>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
