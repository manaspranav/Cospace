"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { BoardElement } from "@/lib/validation/board";

type Path = Extract<BoardElement, { type: "path" }>;

const COLORS = [
  { name: "Black", value: "#0f172a" },
  { name: "Red", value: "#dc2626" },
  { name: "Blue", value: "#2563eb" },
  { name: "Green", value: "#16a34a" },
];

export default function Board({
  roomId,
  initialElements,
  initialVersion,
}: {
  roomId: string;
  initialElements: BoardElement[];
  initialVersion: number;
}) {
  const [elements, setElements] = useState(initialElements);
  const [draft, setDraft] = useState<Path | null>(null);
  const [color, setColor] = useState(COLORS[0].value);
  const [status, setStatus] = useState("Saved");
  const [conflict, setConflict] = useState(false);

  // Refs hold the newest values, which a save running in the background needs.
  const draftRef = useRef<Path | null>(null);
  const latest = useRef(initialElements);
  const saved = useRef(initialElements);
  const version = useRef(initialVersion);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Warn before closing the tab while something is still unsaved.
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (saved.current !== latest.current) e.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // One save at a time. The loop picks up anything drawn while saving.
  async function save() {
    if (saving.current) return;
    saving.current = true;
    try {
      while (saved.current !== latest.current) {
        setStatus("Saving...");
        const sending = latest.current;
        const res = await fetch(`/api/rooms/${roomId}/board`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ elements: sending, version: version.current }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 409) setConflict(true);
          setStatus(data.error ?? "Could not save.");
          return;
        }
        version.current = data.version;
        saved.current = sending;
      }
      setStatus("Saved");
    } catch {
      setStatus("Not saved. Check your connection, then draw again to retry.");
    } finally {
      saving.current = false;
    }
  }

  function change(next: BoardElement[]) {
    latest.current = next;
    setElements(next);
    setStatus("Unsaved changes");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 800);
  }

  // Converts a screen position to the board's own 800 x 500 coordinates.
  function pointFrom(e: PointerEvent<SVGSVGElement>): [number, number] {
    const box = e.currentTarget.getBoundingClientRect();
    return [
      Math.round(((e.clientX - box.left) * 800) / box.width),
      Math.round(((e.clientY - box.top) * 500) / box.height),
    ];
  }

  function start(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 || draftRef.current || conflict) return;
    if (latest.current.length >= 2000) {
      setStatus("The board is full.");
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    draftRef.current = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      type: "path",
      color,
      width: 3,
      points: [pointFrom(e)],
    };
    setDraft(draftRef.current);
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    const current = draftRef.current;
    if (!current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (current.points.length >= 5000) return;
    draftRef.current = { ...current, points: [...current.points, pointFrom(e)] };
    setDraft(draftRef.current);
  }

  function finish(e: PointerEvent<SVGSVGElement>) {
    const current = draftRef.current;
    if (!current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    draftRef.current = null;
    setDraft(null);
    change([...latest.current, current]);
  }

  const button =
    "rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60";

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-2">
        {COLORS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-label={option.name}
            aria-pressed={color === option.value}
            onClick={() => setColor(option.value)}
            style={{ backgroundColor: option.value }}
            className={`h-7 w-7 rounded-full ${
              color === option.value ? "ring-2 ring-indigo-500 ring-offset-2" : ""
            }`}
          />
        ))}
        <button
          type="button"
          onClick={() => change(latest.current.slice(0, -1))}
          disabled={conflict || elements.length === 0}
          className={button}
        >
          Undo
        </button>
        <button
          type="button"
          onClick={() => window.confirm("Clear the whole board for everyone?") && change([])}
          disabled={conflict || elements.length === 0}
          className={button}
        >
          Clear
        </button>
        <span role="status" className="text-xs text-slate-500">
          {status}
        </span>
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-slate-300 bg-white">
        <svg
          viewBox="0 0 800 500"
          aria-label="Whiteboard"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          className="block aspect-[8/5] w-full cursor-crosshair touch-none"
        >
          {[...elements, ...(draft ? [draft] : [])].map((element) =>
            element.type === "path" ? (
              <polyline
                key={element.id}
                // A single point is doubled so that a click leaves a dot.
                points={(element.points.length === 1
                  ? [element.points[0], element.points[0]]
                  : element.points
                ).join(" ")}
                fill="none"
                stroke={element.color}
                strokeWidth={element.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null
          )}
        </svg>
      </div>
    </div>
  );
}