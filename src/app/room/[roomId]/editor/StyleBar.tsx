import type { BoardElement } from "@/lib/validation/board";

export type StyleChange = { color?: string; fill?: string; width?: number; opacity?: number; dashed?: true };

const COLORS = ["#241c3d", "#ffffff", "#6d28d9", "#dc2626", "#16a34a", "#2563eb", "#fde68a", "#fbcfe8", "#bfdbfe", "#bbf7d0"];
const select = "h-8 rounded-lg border border-[#e6e1f3] px-2 text-sm text-slate-900";

function Swatches({ name, value, onPick }: { name: string; value?: string; onPick: (color: string) => void }) {
  return (
    <span className="flex items-center gap-1">
      <span className="text-xs font-semibold text-slate-700">{name}</span>
      {COLORS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`${name} ${color}`}
          aria-pressed={value === color}
          onClick={() => onPick(color)}
          style={{ backgroundColor: color }}
          className={`h-5 w-5 rounded-full border border-slate-300 ${value === color ? "ring-2 ring-violet-600" : ""}`}
        />
      ))}
    </span>
  );
}

// Colours, thickness and transparency for the selected object.
export default function StyleBar({ element, onChange }: { element: BoardElement; onChange: (change: StyleChange) => void }) {
  const widths = element.type === "rect" ? [0, 1, 3, 6, 10] : [1, 3, 6, 10, 20];

  return (
    <div role="group" aria-label="Object style" className="mt-2 flex flex-wrap items-center gap-3 rounded-2xl bg-white p-2 shadow-md">
      {element.type === "rect" && (
        <>
          <Swatches name="Fill" value={element.fill} onPick={(fill) => onChange({ fill })} />
          <button type="button" onClick={() => onChange({ fill: undefined })} className="rounded-lg px-2 py-1 text-xs text-slate-800 hover:bg-violet-50">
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
        <label className="flex items-center gap-1 text-sm text-slate-800">
          <input type="checkbox" checked={!!element.dashed} onChange={(e) => onChange({ dashed: e.target.checked || undefined })} />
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
