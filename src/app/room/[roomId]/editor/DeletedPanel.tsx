"use client";

import { useEffect, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { boundsOf } from "@/frontend/lib/board-geometry";
import { fetchBoardDeletions } from "@/frontend/services/board";
import type { BoardElement } from "@/shared/validation/board";
import Shape from "./Shape";

type Item = { id: string; element: BoardElement; by: string; at: string };

export default function DeletedPanel({
  roomId,
  canRestore,
  onRestore,
  onClose,
}: {
  roomId: string;
  canRestore: boolean;
  onRestore: (element: BoardElement) => void;
  onClose: () => void;
}) {
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    let stopped = false;
    async function load() {
      const res = await fetchBoardDeletions(roomId).catch(() => null);
      if (res?.ok && !stopped) setItems((await res.json()).deleted);
    }
    load();
    const timer = setInterval(load, 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [roomId]);

  return (
    <aside
      aria-label="Deleted items"
      className="absolute bottom-3 right-3 top-3 z-[5] flex w-72 max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#E8E0EF] bg-white shadow-[0_20px_48px_-16px_rgba(41,35,51,0.2)]"
    >
      <header className="flex items-center justify-between border-b border-[#E8E0EF] px-4 py-3">
        <h2 className="text-sm font-semibold text-[#292333]">Deleted items</h2>
        <button
          type="button"
          aria-label="Close deleted items"
          onClick={onClose}
          className="rounded-lg p-1 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>
      <ul className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {!items && <li className="text-sm text-[#756B80]">Loading…</li>}
        {items?.length === 0 && (
          <li className="py-6 text-center text-sm text-[#756B80]">
            Nothing has been deleted.
          </li>
        )}
        {items?.map(({ id, element, by, at }) => {
          const box = boundsOf(element);
          return (
            <li
              key={id}
              className="rounded-xl border border-[#E8E0EF] bg-[#F5F0FA] p-2.5"
            >
              <svg
                aria-hidden
                viewBox={`${box.x - 8} ${box.y - 8} ${box.w + 16} ${box.h + 16}`}
                className="h-20 w-full rounded-lg border border-[#E8E0EF] bg-white"
              >
                <Shape roomId={roomId} element={element} />
              </svg>
              <p className="mt-2 text-xs text-[#292333]">
                <span className="font-semibold">{by}</span> deleted this
              </p>
              <p className="text-[11px] text-[#756B80]" suppressHydrationWarning>
                {new Date(at).toLocaleString()}
              </p>
              {canRestore && (
                <button
                  type="button"
                  onClick={() => onRestore(element)}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#EEE7F6] px-2.5 py-1 text-xs font-semibold text-[#5A3C6E] transition-colors hover:bg-[#E4D8F0]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Restore
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
