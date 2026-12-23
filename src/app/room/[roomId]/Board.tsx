"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { mergeChanges } from "@/lib/board-merge";
import type { BoardElement } from "@/lib/validation/board";

type Point = [number, number];
type Tool = "pen" | "rect" | "text" | "move";
type Step = { before: BoardElement[]; after: BoardElement[] };

const TOOLS: { id: Tool; label: string }[] = [
  { id: "pen", label: "Pen" },
  { id: "rect", label: "Rectangle" },
  { id: "text", label: "Text" },
  { id: "move", label: "Move" },
];

const COLORS = [
  { name: "Black", value: "#0f172a" },
  { name: "Red", value: "#dc2626" },
  { name: "Blue", value: "#2563eb" },
  { name: "Green", value: "#16a34a" },
];

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// A copy of the element shifted by (dx, dy).
function moved(element: BoardElement, dx: number, dy: number): BoardElement {
  if (element.type === "path") {
    return { ...element, points: element.points.map(([x, y]): Point => [x + dx, y + dy]) };
  }
  return { ...element, x: element.x + dx, y: element.y + dy };
}

// Draws one element. In move mode, a wide invisible outline makes it easier to grab.
function Shape({ element, grabbable }: { element: BoardElement; grabbable: boolean }) {
  if (element.type === "text") {
    return (
      <text x={element.x} y={element.y} fontSize={element.size} fill={element.color} className="select-none">
        {element.text}
      </text>
    );
  }

  const outline = (stroke: string, width: number) =>
    element.type === "rect" ? (
      <rect
        x={element.x}
        y={element.y}
        width={Math.max(element.w, 0)}
        height={Math.max(element.h, 0)}
        fill="none"
        stroke={stroke}
        strokeWidth={width}
      />
    ) : (
      <polyline
        // A single point is doubled so that a click leaves a dot.
        points={(element.points.length === 1
          ? [element.points[0], element.points[0]]
          : element.points
        ).join(" ")}
        fill="none"
        stroke={stroke}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );

  return (
    <>
      {outline(element.color, element.width)}
      {grabbable && outline("transparent", 16)}
    </>
  );
}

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
  const [history, setHistory] = useState<Step[]>([]);
  const [draft, setDraft] = useState<BoardElement | null>(null);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState(COLORS[0].value);
  const [status, setStatus] = useState("Saved");
  const [lost, setLost] = useState(false);

  // Refs hold the newest values, which background saving and checking need.
  const draftRef = useRef<BoardElement | null>(null);
  const dragRef = useRef<{ from: Point; original: BoardElement | null } | null>(null);
  const latest = useRef(initialElements);
  const saved = useRef(initialElements);
  const version = useRef(initialVersion);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Fetches the server's board and combines it with anything not yet saved.
  const pull = useCallback(
    async (duringSave: boolean) => {
      const res = await fetch(`/api/rooms/${roomId}/board?since=${version.current}`, {
        cache: "no-store",
      });
      if (res.status === 401 || res.status === 404) {
        setLost(true);
        setStatus("You no longer have access to this board. Reload the page.");
        return false;
      }
      if (!res.ok) return false;
      const data = await res.json();

      // Ignore old answers, and ones that arrive in the middle of a save.
      if ((saving.current && !duringSave) || !data.elements || data.version <= version.current) {
        return true;
      }
      const theirs = data.elements as BoardElement[];
      const next =
        saved.current === latest.current
          ? theirs
          : mergeChanges(saved.current, latest.current, theirs);
      saved.current = theirs;
      version.current = data.version;
      latest.current = next;
      setElements(next);
      return true;
    },
    [roomId]
  );

  // Look for other people's changes every 2 seconds while the tab is visible.
  useEffect(() => {
    if (lost) return;
    let waiting = false;
    const interval = setInterval(async () => {
      if (waiting || saving.current || document.hidden) return;
      waiting = true;
      try {
        await pull(false);
      } catch {
        // Offline for a moment: the next check will try again.
      }
      waiting = false;
    }, 2000);
    return () => clearInterval(interval);
  }, [pull, lost]);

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
    let conflicts = 0;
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
        // Someone saved first: combine their changes with ours and try again.
        if (res.status === 409 && conflicts++ < 5 && (await pull(true))) continue;
        if (!res.ok) {
          setStatus(data.error ?? "Could not save.");
          return;
        }
        version.current = data.version;
        saved.current = sending;
      }
      setStatus("Saved");
    } catch {
      setStatus("Not saved. Check your connection, then make a change to retry.");
    } finally {
      saving.current = false;
    }
  }

  function apply(next: BoardElement[]) {
    latest.current = next;
    setElements(next);
    setStatus("Unsaved changes");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 500);
  }

  // A new change: remember it so Undo can reverse it.
  function change(next: BoardElement[]) {
    const step = { before: latest.current, after: next };
    setHistory((steps) => [...steps.slice(-49), step]);
    apply(next);
  }

  // Reverses only my last change, keeping what others have done since.
  function undo() {
    const step = history.at(-1);
    if (!step || dragRef.current) return;
    setHistory(history.slice(0, -1));
    apply(mergeChanges(step.after, step.before, latest.current));
  }

  // Converts a screen position to the board's own 800 x 500 coordinates.
  function pointFrom(e: PointerEvent<SVGSVGElement>): Point {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - box.left) * 800) / box.width);
    const y = Math.round(((e.clientY - box.top) * 500) / box.height);
    return [Math.min(Math.max(x, 0), 800), Math.min(Math.max(y, 0), 500)];
  }

  function showDraft(element: BoardElement | null) {
    draftRef.current = element;
    setDraft(element);
  }

  function start(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 || dragRef.current || lost) return;
    const point = pointFrom(e);
    const full = latest.current.length >= 2000;
    let original: BoardElement | null = null;

    if (tool === "move") {
      const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id");
      original = latest.current.find((element) => element.id === id) ?? null;
      if (!original) return;
    } else if (full) {
      setStatus("The board is full.");
      return;
    } else if (tool === "text") {
      e.preventDefault();
      const text = window.prompt("Text to add:")?.trim().slice(0, 500);
      if (text) {
        change([
          ...latest.current,
          { id: newId(), type: "text", color, size: 20, x: point[0], y: point[1], text },
        ]);
      }
      return;
    } else if (tool === "pen") {
      showDraft({ id: newId(), type: "path", color, width: 3, points: [point] });
    } else {
      showDraft({ id: newId(), type: "rect", color, width: 3, x: point[0], y: point[1], w: 0, h: 0 });
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { from: point, original };
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current;
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const [x, y] = pointFrom(e);
    const [fromX, fromY] = drag.from;
    const current = draftRef.current;

    if (drag.original) {
      showDraft(moved(drag.original, x - fromX, y - fromY));
    } else if (current?.type === "path" && current.points.length < 5000) {
      showDraft({ ...current, points: [...current.points, [x, y]] });
    } else if (current?.type === "rect") {
      showDraft({
        ...current,
        x: Math.min(fromX, x),
        y: Math.min(fromY, y),
        w: Math.abs(x - fromX),
        h: Math.abs(y - fromY),
      });
    }
  }

  function finish(e: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current;
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const result = draftRef.current;
    dragRef.current = null;
    showDraft(null);

    if (!result) return; // clicked an object without moving it
    if (drag.original) {
      change(latest.current.map((element) => (element.id === result.id ? result : element)));
    } else if (result.type !== "rect" || result.w > 2 || result.h > 2) {
      change([...latest.current, result]);
    }
  }

  // While dragging, show the draft in place of the element it came from.
  const visible = elements.map((element) => (draft?.id === element.id ? draft : element));
  if (draft && !elements.some((element) => element.id === draft.id)) visible.push(draft);

  const button = "rounded-lg border px-3 py-1.5 text-sm font-medium disabled:opacity-60";
  const plain = `${button} border-slate-300 text-slate-800 hover:bg-slate-50`;

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-2">
        {TOOLS.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={tool === option.id}
            onClick={() => setTool(option.id)}
            className={
              tool === option.id ? `${button} border-indigo-600 bg-indigo-600 text-white` : plain
            }
          >
            {option.label}
          </button>
        ))}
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
        <button type="button" onClick={undo} disabled={lost || history.length === 0} className={plain}>
          Undo
        </button>
        <button
          type="button"
          onClick={() => window.confirm("Clear the whole board for everyone?") && change([])}
          disabled={lost || elements.length === 0}
          className={plain}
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
          className={`block aspect-[8/5] w-full touch-none ${
            tool === "move" ? "cursor-move" : "cursor-crosshair"
          }`}
        >
          {visible.map((element) => (
            <g key={element.id} data-id={element.id}>
              <Shape element={element} grabbable={tool === "move"} />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}