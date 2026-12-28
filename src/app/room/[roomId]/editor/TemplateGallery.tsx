import { useState } from "react";
import { X } from "lucide-react";
import { boundsOf } from "@/lib/board-geometry";
import { around } from "@/lib/board-guides";
import { TEMPLATES, type Template } from "@/lib/board-templates";
import Shape from "./Shape";

function Preview({ template, className }: { template: Template; className: string }) {
  const b = around(template.elements.map(boundsOf));
  return (
    <svg aria-hidden viewBox={`${b.x - 20} ${b.y - 20} ${b.w + 40} ${b.h + 40}`} className={`w-full ${className}`}>
      {template.elements.map((element) => <Shape key={element.id} roomId="" element={element} />)}
    </svg>
  );
}

export default function TemplateGallery({ onUse, onClose }: { onUse: (template: Template) => void; onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [chosen, setChosen] = useState(TEMPLATES[0]);
  const words = search.trim().toLowerCase();
  const shown = TEMPLATES.filter(
    (t) => (category === "All" || t.category === category) && `${t.name} ${t.description}`.toLowerCase().includes(words)
  );

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#292333]/35 p-3 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Templates"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-full w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-[#E8E0EF] bg-[#F5F0FA] p-5 text-[#292333] shadow-[0_24px_60px_-16px_rgba(41,35,51,0.3)]"
      >
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-[#292333]">Templates</h2>
          <input
            autoFocus
            aria-label="Search templates"
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="cs-input h-9 min-w-0 flex-1 bg-white py-1.5"
          />
          <button
            type="button"
            aria-label="Close templates"
            onClick={onClose}
            className="rounded-xl p-2 text-[#756B80] transition-colors hover:bg-white hover:text-[#292333]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["All", ...new Set(TEMPLATES.map((t) => t.category))].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                category === name
                  ? "bg-[#6D4B83] text-white"
                  : "border border-[#E8E0EF] bg-white text-[#756B80] hover:text-[#292333]"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <ul className="grid max-h-96 grid-cols-2 content-start gap-2.5 overflow-y-auto pr-1">
            {shown.map((t) => (
              <li key={t.name}>
                <button
                  type="button"
                  aria-pressed={chosen === t}
                  onClick={() => setChosen(t)}
                  className={`w-full rounded-xl border bg-white p-2.5 text-left transition-all ${
                    chosen === t
                      ? "border-[#6D4B83] ring-2 ring-[#6D4B83]/30"
                      : "border-[#E8E0EF] hover:border-[#BDA6D3]"
                  }`}
                >
                  <Preview template={t} className="h-20" />
                  <span className="mt-1 block truncate text-xs font-semibold text-[#292333]">
                    {t.name}
                  </span>
                </button>
              </li>
            ))}
            {shown.length === 0 && (
              <li className="col-span-2 py-8 text-center text-sm text-[#756B80]">
                No templates match. Try another word or category.
              </li>
            )}
          </ul>
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E8E0EF] bg-white p-4">
            <Preview template={chosen} className="h-60" />
            <div>
              <h3 className="text-base font-bold text-[#292333]">{chosen.name}</h3>
              <p className="mt-1 text-sm text-[#756B80]">
                {chosen.description} Made for CoSpace.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUse(chosen)}
              className="mt-auto h-10 rounded-xl bg-[#6D4B83] text-sm font-semibold text-white shadow-[0_2px_8px_-2px_rgba(109,75,131,0.45)] transition-colors hover:bg-[#5A3C6E]"
            >
              Use template
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
