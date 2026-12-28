"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PointerEvent } from "react";
import type { Editors } from "@/shared/domain/board-types";
import { cloneAll, withGroups } from "@/frontend/lib/board-groups";
import { boundsOf, center, fitTo, resizeBox, type Point } from "@/frontend/lib/board-geometry";
import { around, snap, type Guides } from "@/frontend/lib/board-guides";
import { inLayerOrder, topLayer } from "@/shared/domain/board-layers";
import { mergeChanges } from "@/frontend/lib/board-merge";
import type { ShapeName } from "@/frontend/lib/board-shapes";
import { MAX_IMAGE_BYTES } from "@/shared/domain/image-type";
import type { BoardElement, ChartElement } from "@/shared/validation/board";
import ChartEditor, { type ChartDraft } from "./editor/ChartEditor";
import EditorTag from "./editor/EditorTag";
import DeletedPanel from "./editor/DeletedPanel";
import HistoryPanel from "./editor/HistoryPanel";
import Shape, { textCss } from "./editor/Shape";
import { MoreHorizontal, Redo2, Undo2 } from "lucide-react";
import StyleBar, { type StyleChange } from "./editor/StyleBar";
import TextBar, { type TextChange } from "./editor/TextBar";
import ToolRail, { BACKGROUNDS, type Tool } from "./editor/ToolRail";

type Step = { before: BoardElement[]; after: BoardElement[] };
type Drag =
  | { kind: "pan"; client: Point; origin: Point }
  | { kind: "draw"; from: Point }
  | { kind: "many"; from: Point; originals: BoardElement[] }
  | { kind: "move" | "rotate" | "nw" | "ne" | "sw" | "se"; from: Point; original: BoardElement };

const SHORTCUTS: Record<string, Tool> = {
  v: "select", h: "hand", p: "pen", l: "line", a: "arrow", r: "rect", t: "text", s: "sticky", e: "eraser",
};

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const clampZoom = (zoom: number) => Math.min(Math.max(zoom, 0.1), 4);

export default function Board({
  roomId,
  initialElements,
  initialVersion,
  initialBackground = "dots",
  initialCanEdit,
  initialEditors = {},
}: {
  roomId: string;
  initialElements: BoardElement[];
  initialVersion: number;
  initialBackground?: string;
  initialCanEdit: boolean;
  initialEditors?: Editors;
}) {
  const [background, setBackground] = useState(initialBackground);
  const [elements, setElements] = useState(initialElements);
  const [past, setPast] = useState<Step[]>([]);
  const [future, setFuture] = useState<Step[]>([]);
  const [draft, setDraft] = useState<BoardElement | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  // Selecting one object of a group selects all of it.
  const ids = withGroups(elements, selection);
  const selected = ids.length === 1 ? ids[0] : null; // for tools that need exactly one
  const setSelected = (id: string | null) => setSelection(id ? [id] : []);
  // Several objects while they are being dragged together.
  const [dragged, setDragged] = useState<BoardElement[]>([]);
  const draggedRef = useRef<BoardElement[]>([]);
  const [guides, setGuides] = useState<Guides>({});
  const [tool, setTool] = useState<Tool>("select");
  const [color, setColor] = useState("#292333");
  const [shape, setShape] = useState<ShapeName>("rectangle");
  // The colour being tried out in the picker for a selected object.
  const [picking, setPicking] = useState<{ id: string; color: string } | null>(null);
  const colorRef = useRef<HTMLInputElement>(null);
  // The last copied object. It stays on this page, not in the computer's clipboard.
  const copied = useRef<BoardElement[]>([]);
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const [size, setSize] = useState({ w: 800, h: 500 });
  const [status, setStatus] = useState(initialCanEdit ? "Saved" : "View only");
  const [lost, setLost] = useState(false);
  // The object being typed into. A new text object is only added once it has words.
  const [editing, setEditing] = useState<{ element: BoardElement; isNew: boolean } | null>(null);
  const cancelTyping = useRef(false);
  // The owner can change this at any time. The server enforces it as well.
  const [canEdit, setCanEdit] = useState(initialCanEdit);
  const locked = lost || !canEdit;
  const [editors, setEditors] = useState(initialEditors);
  const [showHistory, setShowHistory] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [editingChart, setEditingChart] = useState<ChartElement | null>(null);

  // Refs hold the newest values, which background saving and checking need.
  const draftRef = useRef<BoardElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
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
      const allowed = res.headers.get("X-Can-Edit") !== "false";
      setCanEdit(allowed);
      if (!allowed) {
        // Drop anything unsaved or half done: it can no longer be saved.
        clearTimeout(timer.current);
        latest.current = saved.current;
        setElements(saved.current);
        dragRef.current = null;
        draftRef.current = null;
        setDraft(null);
        setDragged([]);
        setSelection([]);
        setEditing(null);
        setPast([]);
        setFuture([]);
        setStatus("View only");
      } else {
        setStatus((status) => (status === "View only" ? "Saved" : status));
      }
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
      setBackground(data.background ?? "dots");
      setEditors(data.editors ?? {});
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
        setEditors(data.editors ?? {});
      }
      setStatus("Saved");
    } catch {
      setStatus("Not saved. Check your connection, then make a change to retry.");
    } finally {
      saving.current = false;
    }
  }

  const autoSave = useSyncExternalStore(
    (changed) => {
      window.addEventListener("storage", changed);
      return () => window.removeEventListener("storage", changed);
    },
    () => localStorage.getItem("cs-autosave") !== "off",
    () => true
  );

  function toggleAutoSave() {
    localStorage.setItem("cs-autosave", autoSave ? "off" : "on");
    window.dispatchEvent(new Event("storage"));
    clearTimeout(timer.current);
    if (!autoSave) save();
  }

  // Ctrl+S saves now, instead of the browser saving the web page.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      save();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function chooseBackground(next: string) {
    if (locked || next === background) return;
    const before = background;
    setBackground(next);
    try {
      const res = await fetch(`/api/rooms/${roomId}/board`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ background: next }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setBackground(before);
      setStatus("Could not change the background.");
    }
  }

  function apply(next: BoardElement[]) {
    latest.current = next;
    setElements(next);
    setStatus("Unsaved changes");
    clearTimeout(timer.current);
    if (localStorage.getItem("cs-autosave") !== "off") timer.current = setTimeout(save, 500);
  }

  // Zooms and moves so that everything on the board is visible.
  const fit = useCallback((w: number, h: number) => {
    const boxes = latest.current.map(boundsOf);
    if (boxes.length === 0) return setView({ x: 0, y: 0, zoom: 1 });
    const left = Math.min(...boxes.map((b) => b.x)) - 40;
    const top = Math.min(...boxes.map((b) => b.y)) - 40;
    const width = Math.max(...boxes.map((b) => b.x + b.w)) + 40 - left;
    const height = Math.max(...boxes.map((b) => b.y + b.h)) + 40 - top;
    const zoom = clampZoom(Math.min(w / width, h / height, 1.5));
    setView({ x: left - (w / zoom - width) / 2, y: top - (h / zoom - height) / 2, zoom });
  }, []);

  // Zooms while keeping one spot on the screen (px, py) still.
  const zoomAt = useCallback((factor: number, px: number, py: number) => {
    setView((v) => {
      const zoom = clampZoom(v.zoom * factor);
      return { x: v.x + px / v.zoom - px / zoom, y: v.y + py / v.zoom - py / zoom, zoom };
    });
  }, []);

  useEffect(() => {
    const svg = svgRef.current!;
    let first = true;
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      setSize({ w, h });
      if (first) fit(w, h);
      first = false;
    });
    observer.observe(svg);

    // Ctrl + wheel (or pinch) zooms; the wheel alone pans.
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const box = svg.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        zoomAt(Math.exp(-e.deltaY / 300), e.clientX - box.left, e.clientY - box.top);
      } else {
        setView((v) => ({ ...v, x: v.x + e.deltaX / v.zoom, y: v.y + e.deltaY / v.zoom }));
      }
    }
    svg.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      svg.removeEventListener("wheel", wheel);
    };
  }, [fit, zoomAt]);

  // A new change: remember it so Undo can reverse it.
  function change(next: BoardElement[]) {
    if (locked) return;
    const step = { before: latest.current, after: next };
    setPast((steps) => [...steps.slice(-49), step]);
    setFuture([]);
    apply(next);
  }

  // Removes whatever is under the pointer. Touch needs a lookup by position.
  function erase(e: { clientX: number; clientY: number }) {
    const id = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-id]")?.getAttribute("data-id");
    if (!id || !latest.current.some((item) => item.id === id)) return;
    setSelection([]);
    change(latest.current.filter((item) => item.id !== id));
  }

  // Undo and redo only touch my own change, keeping what others have done since.
  function undo() {
    const step = past.at(-1);
    if (!step || locked || dragRef.current) return;
    setPast(past.slice(0, -1));
    setFuture([...future, step]);
    apply(mergeChanges(step.after, step.before, latest.current));
  }

  function redo() {
    const step = future.at(-1);
    if (!step || locked || dragRef.current) return;
    setFuture(future.slice(0, -1));
    setPast([...past, step]);
    apply(mergeChanges(step.before, step.after, latest.current));
  }

  function add(element: BoardElement) {
    if (latest.current.length >= 2000) return setStatus("The board is full.");
    change([...latest.current, { ...element, z: topLayer(latest.current) }]);
    setSelected(element.id);
  }

  // Uploads the file first, then places it in the middle of the screen.
  async function addImage(file: File) {
    if (locked) return;
    if (file.size > MAX_IMAGE_BYTES) return setStatus("Images must be 5 MB or smaller.");
    setStatus("Uploading image...");
    try {
      const picture = await createImageBitmap(file);
      const res = await fetch(`/api/rooms/${roomId}/images`, { method: "POST", body: file });
      const data = await res.json();
      if (!res.ok) return setStatus(data.error ?? "Could not upload the image.");

      // Shrink large pictures to at most 320 board units, keeping their shape.
      const scale = Math.min(320 / Math.max(picture.width, picture.height), 1);
      const w = Math.max(Math.round(picture.width * scale), 8);
      const h = Math.max(Math.round(picture.height * scale), 8);
      add({
        id: newId(), type: "image", imageId: data.imageId, color: "#000000",
        x: Math.round(view.x + size.w / view.zoom / 2 - w / 2),
        y: Math.round(view.y + size.h / view.zoom / 2 - h / 2),
        w, h,
      });
      setTool("select");
    } catch {
      setStatus("Could not upload the image.");
    }
  }

  function replace(element: BoardElement) {
    change(latest.current.map((item) => (item.id === element.id ? element : item)));
  }

  function restyle(id: string, style: TextChange) {
    const item = latest.current.find((other) => other.id === id);
    if (item && (item.type === "rect" || item.type === "text")) replace({ ...item, ...style });
  }

  function paint(id: string, style: StyleChange) {
    const item = latest.current.find((other) => other.id === id);
    if (item) replace({ ...item, ...style } as BoardElement);
  }

  // The selected objects, from the bottom layer to the top.
  function picked() {
    return inLayerOrder(latest.current.filter((item) => ids.includes(item.id)));
  }

  function remove() {
    if (picked().length === 0) return;
    change(latest.current.filter((item) => !ids.includes(item.id)));
    setSelection([]);
  }

  // Adds slightly offset copies on top, and selects them.
  function addCopies(originals: BoardElement[]) {
    if (locked || originals.length === 0) return [];
    if (latest.current.length + originals.length > 2000) {
      setStatus("The board is full.");
      return [];
    }
    const top = topLayer(latest.current);
    const copies = cloneAll(originals, newId).map((item, i) => {
      const box = boundsOf(item);
      return { ...fitTo(item, box, { ...box, x: box.x + 20, y: box.y + 20 }), z: top + i };
    });
    change([...latest.current, ...copies]);
    setSelection(copies.map((item) => item.id));
    setTool("select");
    return copies;
  }

  // Puts a template in the middle of what is on screen, ready to be dragged.
  function insert(template: BoardElement[]) {
    if (locked) return;
    if (latest.current.length + template.length > 2000) return setStatus("The board is full.");
    const whole = around(template.map(boundsOf));
    // Empty board: the middle of the screen. Otherwise to the right of everything,
    // so existing work is never covered.
    const used = latest.current.length > 0 ? around(latest.current.map(boundsOf)) : null;
    const dx = Math.round(used ? used.x + used.w + 120 - whole.x : view.x + size.w / view.zoom / 2 - whole.x - whole.w / 2);
    const dy = Math.round(used ? used.y - whole.y : view.y + size.h / view.zoom / 2 - whole.y - whole.h / 2);
    // Scroll to the new objects.
    if (used) setView((v) => ({ ...v, x: whole.x + dx - 60, y: whole.y + dy - 100 }));
    const top = topLayer(latest.current);
    const added = cloneAll(template, newId).map((item, i) => {
      const box = boundsOf(item);
      return { ...fitTo(item, box, { ...box, x: box.x + dx, y: box.y + dy }), z: top + i };
    });
    change([...latest.current, ...added]);
    setSelection(added.map((item) => item.id));
    setTool("select");
  }

  function insertChart(draft: ChartDraft) {
    if (locked) return;
    const w = 480;
    const h = 320;
    const chart: ChartElement = {
      ...draft,
      id: newId(),
      x: Math.round(view.x + size.w / view.zoom / 2 - w / 2),
      y: Math.round(view.y + size.h / view.zoom / 2 - h / 2),
      w,
      h,
    };
    add(chart);
    setTool("select");
  }

  function saveEditedChart(draft: ChartDraft) {
    if (!editingChart || locked) {
      setEditingChart(null);
      return;
    }
    const latestItem = latest.current.find((item) => item.id === editingChart.id);
    if (latestItem?.type === "chart") {
      replace({
        ...latestItem,
        ...draft,
        id: latestItem.id,
        x: latestItem.x,
        y: latestItem.y,
        w: latestItem.w,
        h: latestItem.h,
      });
    }
    setEditingChart(null);
  }

  function copy() {
    if (picked().length > 0) copied.current = picked();
  }

  function paste() {
    const copies = addCopies(copied.current);
    if (copies.length > 0) copied.current = copies; // the next paste steps further along
  }

  function duplicate() {
    addCopies(picked());
  }

  // Changes every selected object in one step, so that one Undo reverses it.
  function updatePicked(update: (item: BoardElement, index: number) => BoardElement) {
    const next = new Map(picked().map((item, i) => [item.id, update(item, i)]));
    if (next.size > 0) change(latest.current.map((item) => next.get(item.id) ?? item));
  }

  // Moves the selection above or below everything else, keeping its own order.
  function arrange(toFront: boolean) {
    const others = latest.current.filter((item) => !ids.includes(item.id)).map((item) => item.z ?? 0);
    if (others.length === 0) return;
    const start = toFront ? Math.max(...others) + 1 : Math.min(...others) - picked().length;
    updatePicked((item, i) => ({ ...item, z: start + i }));
  }

  function group() {
    if (picked().length < 2) return;
    const groupId = newId();
    updatePicked((item) => ({ ...item, groupId }));
  }

  function ungroup() {
    updatePicked((item) => ({ ...item, groupId: undefined }));
  }

  useEffect(() => {
    function key(e: KeyboardEvent) {
      // Never steal keys from a form, such as the ones in the Share panel.
      if ((e.target as Element).closest?.("input, textarea, select, [role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (k === "z") (e.shiftKey ? redo : undo)();
        else if (k === "y") redo();
        else if (k === "d") duplicate();
        else if (k === "c" && ids.length > 0) copy();
        else if (k === "v" && copied.current.length > 0) paste();
        else if (k === "g") (e.shiftKey ? ungroup : group)();
        else if (e.key === "]") arrange(true);
        else if (e.key === "[") arrange(false);
        else return;
        e.preventDefault();
      } else if (k === "delete" || k === "backspace") remove();
      else if (k === "escape") setSelected(null);
      else {
        if (Object.hasOwn(SHORTCUTS, k)) setTool(SHORTCUTS[k]);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // The browser's "change" event fires when a colour has been chosen. (React's
  // onChange fires on every movement inside the picker, which is only a preview.)
  useEffect(() => {
    const input = colorRef.current!;
    function chooseColour() {
      const item = latest.current.find((element) => element.id === picking?.id);
      // A sticky note has no border, so the picker changes its paper colour.
      if (item?.type === "rect" && item.shape === "sticky") replace({ ...item, fill: input.value });
      else if (item && item.color !== input.value) replace({ ...item, color: input.value });
      setPicking(null);
    }
    input.addEventListener("change", chooseColour);
    return () => input.removeEventListener("change", chooseColour);
  });

  // Converts a screen position to a position on the board.
  function pointFrom(e: { clientX: number; clientY: number }): Point {
    const box = svgRef.current!.getBoundingClientRect();
    return [
      Math.round(view.x + (e.clientX - box.left) / view.zoom),
      Math.round(view.y + (e.clientY - box.top) / view.zoom),
    ];
  }

  function showDraft(element: BoardElement | null) {
    draftRef.current = element;
    setDraft(element);
  }

  function finishTyping(value: string) {
    if (!editing) return;
    setEditing(null);
    if (cancelTyping.current) return;
    const text = value.trim();
    const { element, isNew } = editing;
    if (isNew) {
      if (element.type === "text" && text) add({ ...element, text });
      return;
    }
    const item = latest.current.find((other) => other.id === element.id);
    if (item?.type === "text" && text !== item.text) {
      if (text) replace({ ...item, text });
      else change(latest.current.filter((other) => other.id !== item.id));
    } else if (item?.type === "rect" && text !== (item.text ?? "")) {
      replace({ ...item, text: text || undefined });
    }
  }

  function type(element: BoardElement, isNew = false) {
    cancelTyping.current = false;
    setEditing({ element, isNew });
  }

  function start(e: PointerEvent<SVGSVGElement>) {
    // While typing, a click on the board only finishes the text.
    if (editing || dragRef.current || (e.button !== 0 && e.button !== 1)) return;
    const from = pointFrom(e);
    const target = e.target as Element;

    if (tool === "hand" || e.button === 1 || !canEdit) {
      dragRef.current = { kind: "pan", client: [e.clientX, e.clientY], origin: [view.x, view.y] };
    } else if (locked) {
      return;
    } else if (tool === "select") {
      const handle = target.closest("[data-handle]")?.getAttribute("data-handle");
      const id = handle ? selected : target.closest("[data-id]")?.getAttribute("data-id");
      const original = latest.current.find((item) => item.id === id);
      if (!original) return setSelection([]);
      const family = withGroups(latest.current, [original.id]);
      // Shift + click adds to the selection, or removes from it.
      if (e.shiftKey && !handle) {
        const has = ids.includes(original.id);
        return setSelection(has ? ids.filter((other) => !family.includes(other)) : [...ids, ...family]);
      }
      const together = ids.includes(original.id) ? ids : family;
      setSelection(together);
      if (together.length > 1) {
        dragRef.current = { kind: "many", from, originals: latest.current.filter((item) => together.includes(item.id)) };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      dragRef.current = { kind: (handle ?? "move") as "move", from, original };
    } else if (tool === "text") {
      e.preventDefault();
      type({ id: newId(), type: "text", color, size: 24, x: from[0], y: from[1], text: "" }, true);
      setTool("select");
      return;
    } else if (tool === "sticky") {
      e.preventDefault();
      const note: BoardElement = {
        id: newId(), type: "rect", shape: "sticky", color: "#292333", fill: "#fde68a", width: 0,
        x: from[0] - 90, y: from[1] - 90, w: 180, h: 180, size: 18,
      };
      add(note);
      type(note);
      setTool("select");
      return;
    } else {
      showDraft(
        tool === "rect"
          ? { id: newId(), type: "rect", shape, color, width: 3, x: from[0], y: from[1], w: 0, h: 0 }
          : { id: newId(), type: "path", color, width: 3, points: [from], ...(tool === "arrow" && { endArrow: true }) }
      );
      dragRef.current = { kind: "draw", from };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current;
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (drag.kind === "pan") {
      const [x, y] = drag.origin;
      setView((v) => ({
        ...v,
        x: x - (e.clientX - drag.client[0]) / v.zoom,
        y: y - (e.clientY - drag.client[1]) / v.zoom,
      }));
      return;
    }
    const [x, y] = pointFrom(e);
    const [fromX, fromY] = drag.from;
    if (drag.kind === "draw") {
      const current = draftRef.current;
      if (current?.type === "path" && (tool === "line" || tool === "arrow")) {
        // A straight line only needs its start and end.
        showDraft({ ...current, points: [drag.from, [x, y]] });
      } else if (current?.type === "path" && current.points.length < 5000) {
        showDraft({ ...current, points: [...current.points, [x, y]] });
      } else if (current?.type === "rect") {
        showDraft({ ...current, x: Math.min(fromX, x), y: Math.min(fromY, y), w: Math.abs(x - fromX), h: Math.abs(y - fromY) });
      }
      return;
    }
    if (drag.kind === "many") {
      const still = x === fromX && y === fromY;
      const [dx, dy] = still ? [0, 0] : movement(drag.originals, x - fromX, y - fromY, e.altKey);
      const moved = still ? [] : drag.originals.map((item) => {
        const box = boundsOf(item);
        return fitTo(item, box, { ...box, x: box.x + dx, y: box.y + dy });
      });
      draggedRef.current = moved;
      setDragged(moved);
      return;
    }
    const { original } = drag;
    const box = boundsOf(original);
    if (drag.kind === "move") {
      if (x === fromX && y === fromY) return showDraft(null);
      const [dx, dy] = movement([original], x - fromX, y - fromY, e.altKey);
      showDraft(fitTo(original, box, { ...box, x: box.x + dx, y: box.y + dy }));
    } else if (drag.kind === "rotate") {
      const [cx, cy] = center(box);
      let degrees = Math.round((Math.atan2(y - cy, x - cx) * 180) / Math.PI) + 90;
      if (degrees > 180) degrees -= 360;
      if (e.shiftKey) degrees = Math.round(degrees / 15) * 15;
      showDraft({ ...original, rotation: degrees });
    } else {
      showDraft(fitTo(original, box, resizeBox(box, drag.kind, [x, y], original.rotation ?? 0)));
    }
  }

  // Where the dragged objects should go: the pointer's movement, nudged to line up
  // with other objects. Holding Alt turns the nudging off.
  function movement(originals: BoardElement[], dx: number, dy: number, free: boolean) {
    const moving = around(originals.map(boundsOf));
    const others = latest.current.filter((item) => !originals.some((o) => o.id === item.id)).map(boundsOf);
    const result = snap({ ...moving, x: moving.x + dx, y: moving.y + dy }, free ? [] : others, 6 / view.zoom);
    setGuides(result.guides);
    return [dx + result.dx, dy + result.dy];
  }

  function finish(e: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current;
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const result = draftRef.current;
    dragRef.current = null;
    showDraft(null);
    setGuides({});
    if (drag.kind === "many") {
      const moved = new Map(draggedRef.current.map((item) => [item.id, item]));
      draggedRef.current = [];
      setDragged([]);
      if (moved.size > 0) change(latest.current.map((item) => moved.get(item.id) ?? item));
      return;
    }
    if (!result || drag.kind === "pan") return;
    if (drag.kind !== "draw") replace(result);
    // A click without dragging should not leave a dot behind.
    else if ((tool === "line" || tool === "arrow") && result.type === "path" && result.points.length < 2) return;
    else if (result.type !== "rect" || result.w > 2 || result.h > 2) add(result);
  }

  // While dragging, show the draft in place of the element it came from.
  const visible = elements.map((item) =>
    draft?.id === item.id ? draft : (dragged.find((other) => other.id === item.id) ?? item)
  );
  if (draft && !elements.some((item) => item.id === draft.id)) visible.push(draft);
  const chosen = !locked && tool === "select" ? visible.find((item) => item.id === selected) : undefined;
  const box = chosen && boundsOf(chosen);
  const unit = 1 / view.zoom; // one screen pixel, in board units
  const typed = editing && (visible.find((item) => item.id === editing.element.id) ?? editing.element);
  const typedBox = typed && boundsOf(typed);

  const plain = "cs-btn px-2.5 py-1.5 text-xs sm:text-sm disabled:opacity-40";
  const bar = "flex flex-wrap items-center gap-1 rounded-2xl border border-[#E8E0EF] bg-white p-1.5 shadow-[0_6px_20px_-6px_rgba(41,35,51,0.12)]";
  // Where the floating selection toolbar goes, in screen pixels.
  const boxes = !locked && tool === "select" && dragged.length === 0 ? visible.filter((item) => ids.includes(item.id)).map((item) => boundsOf(item)) : [];
  const pickedTop = (Math.min(...boxes.map((b) => b.y)) - view.y) * view.zoom;
  const pickedBottom = (Math.max(...boxes.map((b) => b.y + b.h)) - view.y) * view.zoom;
  const pickedLeft = (Math.min(...boxes.map((b) => b.x)) - view.x) * view.zoom;
  const above = pickedTop > 190;

  return (
    <div className="flex h-full min-h-[30rem] flex-col">
      <div className="relative z-[3] flex shrink-0 flex-wrap items-center justify-center gap-2 border-b border-[#E8E0EF] bg-white p-2">
      {canEdit && <ToolRail tool={tool} shape={shape} onTool={setTool} onShape={setShape} onTemplate={insert} onInsertChart={insertChart} background={background} onBackground={chooseBackground} onImage={addImage} />}
      <div className={`${bar} max-w-full`}>
        <input
          ref={colorRef}
          type="color"
          disabled={locked}
          aria-label="Colour"
          value={
            !chosen
              ? color
              : picking?.id === chosen.id
                ? picking.color
                : chosen.type === "rect" && chosen.shape === "sticky"
                  ? (chosen.fill ?? "#fde68a")
                  : chosen.color
          }
          onChange={(e) => {
            setColor(e.target.value);
            if (chosen) setPicking({ id: chosen.id, color: e.target.value });
          }}
          className="h-8 w-9 cursor-pointer rounded-lg border border-[#E8E0EF] bg-white p-0.5"
        />
        <button type="button" onClick={undo} disabled={locked || past.length === 0} className={plain} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 className="h-4 w-4" /></button>
        <button type="button" onClick={redo} disabled={locked || future.length === 0} className={plain} title="Redo (Ctrl+Y)" aria-label="Redo"><Redo2 className="h-4 w-4" /></button>
        <details className="relative">
          <summary title="More" aria-label="More board options" className={`${plain} grid cursor-pointer list-none place-items-center`}>
            <MoreHorizontal className="h-4 w-4" />
          </summary>
          <div onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")} className="absolute right-0 top-full z-[4] mt-2 flex w-52 flex-col gap-0.5 rounded-2xl border border-[#E8E0EF] bg-white p-1.5 shadow-[0_18px_40px_-14px_rgba(41,35,51,0.2)]">
        <button
          type="button" data-danger
          onClick={() => window.confirm("Clear the whole board for everyone?") && change([])}
          disabled={locked || elements.length === 0}
          className={`${plain} justify-start`}
        >
          Clear
        </button>
        <button type="button" aria-pressed={showHistory} onClick={() => setShowHistory(!showHistory)} className={`${plain} cs-toggle justify-start`}>
          {showHistory ? "✓ Hide edit history" : "Show edit history"}
        </button>
            <button type="button" aria-pressed={showDeleted} onClick={() => setShowDeleted(!showDeleted)} className={`${plain} cs-toggle justify-start`}>
              {showDeleted ? "Hide deleted items" : "Show deleted items"}
            </button>
          </div>
        </details>
        <span role="status" className={`flex items-center gap-1.5 px-2 text-xs font-medium ${status === "Unsaved changes" ? "text-[#943449]" : "text-[#756B80]"}`}>
          <span aria-hidden className={`h-2 w-2 rounded-full ${status === "Saved" ? "bg-[#6D4B83]" : status === "Saving..." ? "bg-[#BDA6D3] cs-pulse-soft" : "bg-[#943449]"}`} />
          {status === "Unsaved changes" ? "Not saved" : status === "Saved" ? "Saved to workspace" : status}
        </span>
        {!locked && (
          <>
            <button type="button" onClick={save} disabled={status === "Saved" || status === "Saving..."} title="Save to this workspace (Ctrl+S)"
              className="rounded-xl bg-[#6D4B83] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_2px_6px_-1px_rgba(109,75,131,0.4)] transition-colors hover:bg-[#5A3C6E] disabled:opacity-35 disabled:shadow-none sm:text-sm">
              Save
            </button>
            <button type="button" role="switch" aria-checked={autoSave} onClick={toggleAutoSave} title="Save every change automatically" className="flex items-center gap-2 px-1 text-xs font-medium text-[#292333]">
              Auto-save
              <span aria-hidden className={`flex h-5 w-9 rounded-full p-0.5 transition-colors ${autoSave ? "justify-end bg-[#6D4B83]" : "justify-start bg-[#D7C9E4]"}`}>
                <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
              </span>
            </button>
          </>
        )}
      </div>

      </div>

      <div className="relative min-h-0 flex-1">
      <div className="relative h-full overflow-hidden">
      {showDeleted && (
        <DeletedPanel roomId={roomId} canRestore={!locked} onClose={() => setShowDeleted(false)}
          onRestore={(element) => {
            if (!latest.current.some((item) => item.id === element.id)) change([...latest.current, element]);
          }} />
      )}
      <svg
        ref={svgRef}
        viewBox={`${view.x} ${view.y} ${size.w / view.zoom} ${size.h / view.zoom}`}
        aria-label="Whiteboard"
        onPointerDown={(e) => (tool === "eraser" ? erase(e) : start(e))}
        onPointerMove={(e) => (tool === "eraser" ? e.buttons === 1 && erase(e) : move(e))}
        onPointerUp={finish}
        onPointerCancel={finish}
        onDoubleClick={(e) => {
          const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? selected;
          const item = latest.current.find((element) => element.id === id);
          if (locked || tool !== "select") return;
          if (item?.type === "chart") {
            setEditingChart(item);
            return;
          }
          if (item?.type !== "rect" && item?.type !== "text") return;
          type(item);
        }}
        className={`block h-full w-full touch-none ${
          tool === "hand" ? "cursor-grab" : tool === "select" ? "cursor-default" : "cursor-crosshair"
        }`}
      >
        <defs>
          <pattern id="dots" width={24} height={24} patternUnits="userSpaceOnUse">
            <circle cx={1.5} cy={1.5} r={1.5} fill="#d5d1c4" />
          </pattern>
          <pattern id="grid" width={24} height={24} patternUnits="userSpaceOnUse">
            <path d="M 24 0 H 0 V 24" fill="none" stroke="#e9e6dc" strokeWidth={1} />
          </pattern>
        </defs>
        <rect
          x={view.x}
          y={view.y}
          width={size.w / view.zoom}
          height={size.h / view.zoom}
          fill={BACKGROUNDS.find((option) => option.id === background)?.color}
        />
        {(background === "dots" || background === "grid") && (
          <rect x={view.x} y={view.y} width={size.w / view.zoom} height={size.h / view.zoom} fill={`url(#${background})`} />
        )}
        {inLayerOrder(visible).map((item) => {
          const by = editors[item.id];
          return (
            <g key={item.id}>
              {/* Shown by the browser when the pointer rests on the object. */}
              {by && <title suppressHydrationWarning>{`Last edited by ${by.name}, ${new Date(by.at).toLocaleString()}`}</title>}
              <Shape roomId={roomId} element={item.id === typed?.id && (item.type === "rect" || item.type === "text") ? { ...item, text: "" } : item} />
            </g>
          );
        })}
        {tool === "select" && ids.length > 1 &&
          visible.filter((item) => ids.includes(item.id)).map((item) => {
            const outline = boundsOf(item);
            return (
              <rect
                key={item.id}
                x={outline.x}
                y={outline.y}
                width={outline.w}
                height={outline.h}
                transform={`rotate(${item.rotation ?? 0} ${center(outline).join(" ")})`}
                fill="none"
                stroke="#6D4B83"
                strokeWidth={1.5 * unit}
                strokeDasharray={5 * unit}
                pointerEvents="none"
              />
            );
          })}
        <g stroke="#BDA6D3" strokeWidth={unit} pointerEvents="none">
          {guides.x !== undefined && <line x1={guides.x} x2={guides.x} y1={view.y} y2={view.y + size.h / view.zoom} />}
          {guides.y !== undefined && <line y1={guides.y} y2={guides.y} x1={view.x} x2={view.x + size.w / view.zoom} />}
        </g>
        {chosen && box && (
          <g transform={`rotate(${chosen.rotation ?? 0} ${center(box).join(" ")})`} stroke="#6D4B83" strokeWidth={1.5 * unit} fill="#fff">
            <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" pointerEvents="none" />
            <circle data-handle="rotate" cx={box.x + box.w / 2} cy={box.y - 24 * unit} r={7 * unit} className="cursor-grab" />
            {(["nw", "ne", "sw", "se"] as const).map((corner) => (
              <rect
                key={corner}
                data-handle={corner}
                x={(corner.includes("w") ? box.x : box.x + box.w) - 6 * unit}
                y={(corner.includes("n") ? box.y : box.y + box.h) - 6 * unit}
                width={12 * unit}
                height={12 * unit}
                rx={3 * unit}
                className={corner === "nw" || corner === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize"}
              />
            ))}
          </g>
        )}
        {/* Floating name tags, drawn last so that nothing covers them. */}
        {visible.map((item) => {
          const by = editors[item.id];
          if (!by || !showHistory) return null;
          const tag = boundsOf(item);
          return <EditorTag key={item.id} name={by.name} x={tag.x + tag.w} y={tag.y} unit={unit} />;
        })}
      </svg>

      {boxes.length > 0 && !typed && (
        <div
          className="absolute z-[1] flex w-max max-w-[min(30rem,100%)] flex-col items-start gap-1"
          style={{
            left: Math.max(8, Math.min(pickedLeft, size.w - 480)),
            top: above ? pickedTop - 48 : Math.max(70, Math.min(pickedBottom + 16, size.h - 170)),
            transform: above ? "translateY(-100%)" : undefined,
          }}
        >
          <div className={bar}>
            {chosen?.type === "chart" && (
              <button
                type="button"
                onClick={() => setEditingChart(chosen)}
                className="cs-btn cs-primary px-3 py-1.5 text-xs sm:text-sm"
              >
                Edit data
              </button>
            )}
            <button type="button" onClick={copy} title="Ctrl + C, then Ctrl + V" className={plain}>Copy</button>
            <button type="button" onClick={duplicate} title="Ctrl + D" className={plain}>Duplicate</button>
            <button type="button" onClick={() => arrange(true)} title="Ctrl + ]" className={plain}>To front</button>
            <button type="button" onClick={() => arrange(false)} title="Ctrl + [" className={plain}>To back</button>
            {ids.length > 1 && <button type="button" onClick={group} title="Ctrl + G" className={plain}>Group</button>}
            {elements.some((item) => ids.includes(item.id) && item.groupId) && (
              <button type="button" onClick={ungroup} title="Ctrl + Shift + G" className={plain}>Ungroup</button>
            )}
            <button type="button" onClick={remove} data-danger className={plain}>Delete</button>
          </div>
      {chosen && (chosen.type === "rect" || chosen.type === "text") && (chosen.type === "text" || chosen.shape === "sticky" || chosen.text) && (
        <TextBar element={chosen} onChange={(style) => restyle(chosen.id, style)} />
      )}

      {chosen && chosen.type !== "chart" && <StyleBar element={chosen} onChange={(style) => paint(chosen.id, style)} />}

        </div>
      )}

      {editingChart && (
        <ChartEditor
          initial={editingChart}
          isEditing
          onClose={() => setEditingChart(null)}
          onSave={saveEditedChart}
        />
      )}

      {showHistory && (
        <HistoryPanel
          elements={elements}
          editors={editors}
          onPick={(picked) => {
            setTool("select");
            setSelection(picked);
          }}
        />
      )}

      {typed && typedBox && (typed.type === "rect" || typed.type === "text") && (
        <textarea
          key={typed.id}
          autoFocus
          aria-label="Text on the board"
          maxLength={500}
          defaultValue={typed.text ?? ""}
          onFocus={(e) => e.target.select()}
          onBlur={(e) => finishTyping(e.target.value)}
          onKeyDown={(e) => {
            // Escape cancels. Enter finishes; in shapes, Shift + Enter adds a line.
            if (e.key === "Escape") cancelTyping.current = true;
            else if (e.key !== "Enter" || (e.shiftKey && typed.type === "rect") || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
          className={`absolute resize-none overflow-hidden rounded bg-transparent leading-tight outline-2 outline-[#6D4B83] ${
            typed.type === "rect" ? "p-2" : "whitespace-nowrap"
          }`}
          style={{
            left: (typedBox.x - view.x) * view.zoom,
            top: (typedBox.y - view.y) * view.zoom,
            width: typed.type === "rect" ? typedBox.w * view.zoom : Math.max(typedBox.w * view.zoom, 240),
            height: typedBox.h * view.zoom,
            fontSize: (typed.size ?? 18) * view.zoom,
            ...textCss(typed),
            textAlign: typed.type === "rect" ? (typed.align ?? "center") : "left",
            color: typed.type === "rect" ? (typed.textColor ?? "#292333") : typed.color,
            transform: `rotate(${typed.rotation ?? 0}deg)`,
          }}
        />
      )}
      </div>

      <div className={`${bar} absolute bottom-3 right-3`}>
        <button type="button" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.2, size.w / 2, size.h / 2)} className={plain}>−</button>
        <span className="w-12 text-center text-sm">{Math.round(view.zoom * 100)}%</span>
        <button type="button" aria-label="Zoom in" onClick={() => zoomAt(1.2, size.w / 2, size.h / 2)} className={plain}>+</button>
        <button type="button" onClick={() => fit(size.w, size.h)} className={plain}>Fit</button>
      </div>
      </div>
    </div>
  );
}