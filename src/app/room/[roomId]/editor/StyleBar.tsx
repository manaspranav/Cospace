import type { BoardElement } from "@/shared/validation/board";

export type StyleChange = { color?: string; fill?: string; width?: number; opacity?: number; dashed?: true };

const COLORS = ["#292333", "#ffffff", "#6D4B83", "#BDA6D3", "#dc2626", "#16a34a", "#fde68a", "#fbcfe8", "#bfdbfe", "#bbf7d0"];
const select = "h-8 rounded-lg border border-[#E8E0EF] bg-white px-2 text-xs font-medium text-[#292333] focus:border-[#6D4B83] focus:outline-none";

function Swatches({ name, value, onPick }: { name: string; value?: string; onPick: (color: string) => void }) {
  return (
    <span className="flex items-center gap-1">
      <span className="text-xs font-semibold text-[#756B80]">{name}</span>
      {COLORS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`${name} ${color}`}
          aria-pressed={value === color}
          onClick={() => onPick(color)}
          style={{ backgroundColor: color }}
          className={`h-5 w-5 rounded-full border border-[#D7C9E4] transition-transform hover:scale-110 ${
            value === color ? "ring-2 ring-[#6D4B83] ring-offset-1" : ""
          }`}
        />
      ))}
    </span>
  );
}

// Colours, thickness and transparency for the selected object.
export default function StyleBar({ element, onChange }: { element: BoardElement; onChange: (change: StyleChange) => void }) {
  const widths = element.type === "rect" ? [0, 1, 3, 6, 10] : [1, 3, 6, 10, 20];

  return (
    <div
      role="group"
      aria-label="Object style"
      className="mt-1 flex flex-wrap items-center gap-3 rounded-2xl border border-[#E8E0EF] bg-white p-2 shadow-[0_8px_24px_-8px_rgba(41,35,51,0.14)]"
    >
      {element.type === "rect" && (
        <>
          <Swatches name="Fill" value={element.fill} onPick={(fill) => onChange({ fill })} />
          <button
            type="button"
            onClick={() => onChange({ fill: undefined })}
            className="rounded-lg px-2 py-1 text-xs font-medium text-[#756B80] hover:bg-[#EEE7F6] hover:text-[#292333]"
          >
            No fill
          </button>
        </>
      )}

      {(element.type === "rect" || element.type === "path") && (
        <>
          {/* A border colour is only visible if the border has some thickness. */}
          <Swatches
            name={element.type === "rect" ? "Border" : "Line"}
            value={element.color}
            onPick={(color) => onChange({ color, ...(element.width === 0 && { width: 3 }) })}
          />
          <select aria-label="Thickness" value={element.width} onChange={(e) => onChange({ width: Number(e.target.value) })} className={select}>
            {[...new Set([...widths, element.width])].sort((a, b) => a - b).map((width) => (
              <option key={width} value={width}>{width === 0 ? "No border" : `${width} px`}</option>
            ))}
          </select>
        </>
      )}

      {element.type === "path" && (
        <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#292333]">
          <input
            type="checkbox"
            checked={!!element.dashed}
            onChange={(e) => onChange({ dashed: e.target.checked || undefined })}
            className="h-3.5 w-3.5 rounded accent-[#6D4B83]"
          />
          Dashed
        </label>
      )}

      <select aria-label="Transparency" value={element.opacity ?? 1} onChange={(e) => onChange({ opacity: Number(e.target.value) })} className={select}>
        {[...new Set([1, 0.75, 0.5, 0.25, element.opacity ?? 1])].sort((a, b) => b - a).map((opacity) => (
          <option key={opacity} value={opacity}>{Math.round(opacity * 100)}% visible</option>
        ))}
      </select>
    </div>
  );
}
