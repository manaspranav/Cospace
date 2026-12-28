"use client";

import { useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { EMOJIS, GROUPS } from "@/shared/domain/reactions";

// The full emoji set, with search and one tab per group.
export default function EmojiPicker({
  onPick,
  onClose,
}: {
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const [group, setGroup] = useState(0);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const shown = EMOJIS.filter((e) =>
    query ? e.label.includes(query) : e.group === group
  );

  return (
    <div
      role="dialog"
      aria-label="All reactions"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="fixed bottom-4 right-4 z-30 flex h-[26rem] max-h-[calc(100dvh-2rem)] w-[min(22rem,calc(100vw-2rem))] flex-col rounded-2xl border border-[#E8E0EF] bg-white p-3 shadow-[0_24px_56px_-16px_rgba(41,35,51,0.24)]"
    >
      <div className="flex gap-2">
        <input
          autoFocus
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search emoji"
          aria-label="Search emoji"
          className="cs-input h-9 min-w-0 flex-1 py-1.5"
        />
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="rounded-xl p-2 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {!query && (
        <div className="mt-2.5 flex gap-1 overflow-x-auto pb-1">
          {GROUPS.map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={group === i}
              onClick={() => setGroup(i)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                group === i
                  ? "bg-[#EEE7F6] text-[#5A3C6E]"
                  : "text-[#756B80] hover:bg-[#EEE7F6] hover:text-[#292333]"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {/* The key scrolls back to the top when the group changes. */}
      <div
        key={group}
        className="mt-2 grid flex-1 grid-cols-6 content-start gap-1 overflow-y-auto"
      >
        {shown.map((e) => (
          <button
            key={e.file}
            type="button"
            title={e.label}
            aria-label={e.label}
            onClick={() => onPick(e.emoji)}
            className="grid aspect-square place-items-center rounded-xl transition-colors hover:bg-[#EEE7F6]"
          >
            <Image
              unoptimized
              loading="lazy"
              src={`/reactions/${e.file}.webp`}
              alt=""
              width={32}
              height={32}
            />
          </button>
        ))}
        {shown.length === 0 && (
          <p className="col-span-6 py-8 text-center text-sm text-[#756B80]">
            No emoji found. Try another word.
          </p>
        )}
      </div>
    </div>
  );
}
