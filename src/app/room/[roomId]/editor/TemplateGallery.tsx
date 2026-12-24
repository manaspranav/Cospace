import { useState } from "react";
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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/30 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Templates"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-full w-full max-w-4xl flex-col gap-3 overflow-y-auto rounded-xl bg-[#F5F3ED] p-4 text-[#202A2E] shadow-2xl"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">Templates</h2>
          <input autoFocus aria-label="Search templates" placeholder="Search templates" value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 min-w-0 flex-1 rounded-lg border border-[#e4e1d8] bg-white px-3 text-sm" />
          <button type="button" onClick={onClose} className="cs-btn px-3 text-sm">Close</button>
        </div>
        <div className="flex flex-wrap gap-1">
          {["All", ...new Set(TEMPLATES.map((t) => t.category))].map((name) => (
            <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)} className="cs-btn px-3 text-sm">{name}</button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <ul className="grid max-h-96 grid-cols-2 content-start gap-2 overflow-y-auto">
            {shown.map((t) => (
              <li key={t.name}>
                <button type="button" aria-pressed={chosen === t} onClick={() => setChosen(t)} className={`w-full rounded-lg border bg-white p-2 text-left ${chosen === t ? "border-[#3D8277] ring-2 ring-[#3D8277]" : "border-[#e4e1d8]"}`}>
                  <Preview template={t} className="h-20" />
                  <span className="text-sm font-medium">{t.name}</span>
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="col-span-2 text-sm">No templates match. Try another word or category.</li>}
          </ul>
          <div className="flex flex-col gap-2 rounded-lg bg-white p-3">
            <Preview template={chosen} className="h-64" />
            <h3 className="font-semibold">{chosen.name}</h3>
            <p className="text-sm">{chosen.description} Made for CoSpace.</p>
            <button type="button" onClick={() => onUse(chosen)} className="h-9 rounded-lg bg-[#3D8277] text-sm font-semibold text-white hover:bg-[#326b62]">Use template</button>
          </div>
        </div>
      </div>
    </div>
  );
}
