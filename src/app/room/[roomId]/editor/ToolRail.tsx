import { Fragment, useRef, useState } from "react";
import Icon from "./Icon";
import { SHAPES, shapePath, type ShapeName } from "@/frontend/lib/board-shapes";
import ChartEditor, { type ChartDraft } from "./ChartEditor";
import TemplateGallery from "./TemplateGallery";
import type { BoardElement } from "@/shared/validation/board";

export type Tool = "select" | "hand" | "pen" | "line" | "arrow" | "rect" | "text" | "sticky" | "eraser";

const RAIL: { id: Tool; label: string; key: string }[] = [
  { id: "select", label: "Select", key: "V" },
  { id: "hand", label: "Hand", key: "H" },
  { id: "pen", label: "Draw", key: "P" },
  { id: "eraser", label: "Eraser", key: "E" },
  { id: "rect", label: "Shapes", key: "R" },
  { id: "arrow", label: "Arrow", key: "A" },
  { id: "text", label: "Text", key: "T" },
  { id: "sticky", label: "Sticky", key: "S" },
];

export const BACKGROUNDS = [
  { id: "dots", label: "Dots", color: "#FBFAF6" },
  { id: "grid", label: "Grid", color: "#FBFAF6" },
  { id: "plain", label: "Plain white", color: "#ffffff" },
  { id: "lavender", label: "Lavender", color: "#ece7fb" },
  { id: "cream", label: "Cream", color: "#fdf6dc" },
  { id: "mint", label: "Mint", color: "#e3f6ea" },
];

const tile = "flex h-20 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium text-[#292333] transition-colors";

// The tool rail, plus the Elements panel when a shape or line tool is active.
export default function ToolRail({
  tool,
  shape,
  onTool,
  onShape,
  onTemplate,
  onInsertChart,
  background,
  onBackground,
  onImage,
}: {
  tool: Tool;
  shape: ShapeName;
  onTool: (tool: Tool) => void;
  onShape: (shape: ShapeName) => void;
  onTemplate: (elements: BoardElement[]) => void;
  onInsertChart: (draft: ChartDraft) => void;
  background: string;
  onBackground: (background: string) => void;
  onImage: (file: File) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<"templates" | "charts" | "backgrounds" | null>(null);
  const open = !panel && (tool === "rect" || tool === "line" || tool === "arrow");

  const items = [
    ...SHAPES.map((option) => ({
      id: option.id as string,
      label: option.label,
      path: shapePath(option.id, { x: 4, y: 4, w: 32, h: option.id === "pill" ? 20 : 32 }),
      active: tool === "rect" && shape === option.id,
      pick: () => {
        onShape(option.id);
        onTool("rect");
      },
    })),
    { id: "line", label: "Line", path: "M 6 34 L 34 6", active: tool === "line", pick: () => onTool("line") },
    { id: "arrow", label: "Arrow", path: "M 6 34 L 34 6 M 20 6 H 34 V 20", active: tool === "arrow", pick: () => onTool("arrow") },
    ...(["pen", "text", "sticky"] as const).map((id) => ({
      id: id as string,
      label: { pen: "Draw", text: "Text", sticky: "Sticky note" }[id],
      path: { pen: "M6 30C12 6 20 40 34 10", text: "M8 10V7h24v3M20 7v27", sticky: "M7 7h26v18l-8 8H7z" }[id],
      active: tool === id,
      pick: () => onTool(id),
    })),
  ].filter((item) => item.label.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <nav
        aria-label="Tools"
        className="flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border border-[#E8E0EF] bg-white p-1.5 shadow-[0_6px_20px_-6px_rgba(41,35,51,0.1)]"
      >
        {RAIL.map((item) => {
          const active = !panel && (item.id === "rect" ? open && tool !== "arrow" : tool === item.id);
          return (
            <Fragment key={item.id}>
              {(item.id === "pen" || item.id === "text") && (
                <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-[#E8E0EF]" />
              )}
              <button
                type="button"
                title={`${item.label} (${item.key})`}
                aria-pressed={active}
                onClick={() => {
                  setPanel(null);
                  onTool(item.id);
                }}
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6D4B83] sm:h-10 sm:w-10 ${
                  active
                    ? "bg-[#6D4B83] text-white shadow-[0_2px_8px_-2px_rgba(109,75,131,0.5)]"
                    : "text-[#292333] hover:bg-[#EEE7F6] hover:text-[#5A3C6E]"
                }`}
              >
                <Icon name={item.id as "select"} />
                <span className="sr-only">{item.label}</span>
              </button>
            </Fragment>
          );
        })}
        <button
          type="button"
          title="Add image"
          onClick={() => fileInput.current?.click()}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#292333] transition-colors hover:bg-[#EEE7F6] hover:text-[#5A3C6E] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6D4B83] sm:h-10 sm:w-10"
        >
          <Icon name="image" />
          <span className="sr-only">Image</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so the same file can be picked again
            if (file) onImage(file);
          }}
        />
        {(
          [
            { id: "templates", label: "Templates" },
            { id: "charts", label: "Charts & Data" },
            { id: "backgrounds", label: "Backgrounds" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={item.label}
            aria-pressed={panel === item.id}
            onClick={() => {
              setPanel(panel === item.id ? null : item.id);
              onTool("select");
            }}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#6D4B83] sm:h-10 sm:w-10 ${
              panel === item.id
                ? "bg-[#6D4B83] text-white shadow-[0_2px_8px_-2px_rgba(109,75,131,0.5)]"
                : "text-[#292333] hover:bg-[#EEE7F6] hover:text-[#5A3C6E]"
            }`}
          >
            <Icon name={item.id as "select"} />
            <span className="sr-only">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Portal modals rendered OUTSIDE any z-index / overflow / backdrop-blur container */}
      {panel === "templates" && (
        <TemplateGallery
          onClose={() => setPanel(null)}
          onUse={(template) => {
            setPanel(null);
            onTemplate(template.elements);
          }}
        />
      )}

      {panel === "charts" && (
        <ChartEditor
          onClose={() => setPanel(null)}
          onSave={(draft) => {
            setPanel(null);
            onInsertChart(draft);
          }}
        />
      )}

      <div className="absolute left-2 top-full z-[40] mt-2 flex h-[min(32rem,65dvh)] max-w-[calc(100%-1rem)] overflow-hidden rounded-2xl border border-[#E8E0EF] shadow-[0_20px_48px_-16px_rgba(41,35,51,0.2)] empty:hidden">

        {panel === "backgrounds" && (
          <div className="flex w-56 flex-col gap-2 overflow-y-auto bg-white p-3.5">
            <h3 className="text-sm font-semibold text-[#292333]">
              Background for everyone
            </h3>
            {BACKGROUNDS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={background === option.id}
                onClick={() => onBackground(option.id)}
                style={{ backgroundColor: option.color }}
                className={`rounded-xl border px-3 py-2.5 text-left text-sm font-medium text-[#292333] transition-all ${
                  background === option.id
                    ? "border-[#6D4B83] ring-2 ring-[#6D4B83]/30"
                    : "border-[#E8E0EF] hover:border-[#BDA6D3]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        {open && (
          <div className="w-56 overflow-y-auto bg-white p-3.5">
            <input
              aria-label="Search shapes and tools"
              placeholder="Search shapes and tools"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="cs-input h-9 py-1.5"
            />
            <h3 className="my-3 text-sm font-semibold text-[#292333]">
              Shapes and tools
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.active}
                  onClick={item.pick}
                  className={`${tile} ${
                    item.active
                      ? "bg-[#EEE7F6] ring-2 ring-[#6D4B83]"
                      : "bg-[#F5F0FA] hover:bg-[#EEE7F6]/60"
                  }`}
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 40 40"
                    className="h-9 w-9"
                    fill="none"
                    stroke={item.active ? "#6D4B83" : "#292333"}
                    strokeWidth={2.2}
                  >
                    <path d={item.path} strokeLinejoin="round" />
                  </svg>
                  {item.label}
                </button>
              ))}
            </div>
            {items.length === 0 && (
              <p className="mt-2 text-sm text-[#756B80]">Nothing found.</p>
            )}
          </div>
        )}
      </div>
    </>
  );
}
