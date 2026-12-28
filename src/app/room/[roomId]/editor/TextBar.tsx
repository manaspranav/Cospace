import type { BoardElement } from "@/shared/validation/board";

type Styled = Exclude<BoardElement, { type: "path" | "image" | "chart" }>;
export type TextChange = Partial<
  Pick<Styled, "font" | "size" | "bold" | "italic" | "underline" | "strike" | "align">
> & { color?: string; textColor?: string };

const COLORS = ["#292333", "#ffffff", "#6D4B83", "#BDA6D3", "#dc2626", "#16a34a"];
const TOGGLES = [
  { key: "bold", label: "B", name: "Bold", look: "font-bold" },
  { key: "italic", label: "I", name: "Italic", look: "italic" },
  { key: "underline", label: "U", name: "Underline", look: "underline" },
  { key: "strike", label: "S", name: "Strikethrough", look: "line-through" },
] as const;

const button = "h-8 min-w-8 rounded-lg px-2 text-xs font-medium text-[#292333] transition-colors";

// Formatting for the selected text, shape or sticky note.
export default function TextBar({ element, onChange }: { element: Styled; onChange: (change: TextChange) => void }) {
  const size = element.size ?? 18;
  const look = (on: boolean) =>
    `${button} ${on ? "bg-[#6D4B83] !text-white" : "hover:bg-[#EEE7F6] hover:text-[#5A3C6E]"}`;
  const resize = (step: number) => onChange({ size: Math.min(Math.max(size + step, 8), 200) });

  return (
    <div
      role="group"
      aria-label="Text style"
      className="mt-1 flex flex-wrap items-center gap-1 rounded-2xl border border-[#E8E0EF] bg-white p-1.5 shadow-[0_8px_24px_-8px_rgba(41,35,51,0.14)]"
    >
      <select
        aria-label="Font"
        value={element.font ?? "sans"}
        onChange={(e) => onChange({ font: e.target.value as Styled["font"] })}
        className="h-8 rounded-lg border border-[#E8E0EF] bg-white px-2 text-xs font-medium text-[#292333] focus:border-[#6D4B83] focus:outline-none"
      >
        <option value="sans">Sans</option>
        <option value="serif">Serif</option>
        <option value="mono">Mono</option>
        <option value="hand">Handwriting</option>
      </select>
      <button type="button" aria-label="Smaller text" onClick={() => resize(-2)} className={look(false)}>−</button>
      <span className="w-8 text-center text-xs font-semibold text-[#292333]">{size}</span>
      <button type="button" aria-label="Bigger text" onClick={() => resize(2)} className={look(false)}>+</button>
      {TOGGLES.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-label={item.name}
          aria-pressed={!!element[item.key]}
          onClick={() => onChange({ [item.key]: element[item.key] ? undefined : true })}
          className={`${look(!!element[item.key])} ${item.look}`}
        >
          {item.label}
        </button>
      ))}
      {/* A single line of plain text has no width to align inside. */}
      {element.type === "rect" &&
        (["left", "center", "right"] as const).map((align) => (
          <button
            key={align}
            type="button"
            aria-pressed={(element.align ?? "center") === align}
            onClick={() => onChange({ align })}
            className={`${look((element.align ?? "center") === align)} capitalize`}
          >
            {align}
          </button>
        ))}
      {COLORS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`Text colour ${color}`}
          onClick={() => onChange(element.type === "text" ? { color } : { textColor: color })}
          style={{ backgroundColor: color }}
          className="h-5 w-5 rounded-full border border-[#D7C9E4] transition-transform hover:scale-110"
        />
      ))}
    </div>
  );
}
