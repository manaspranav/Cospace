"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Clock,
  Layers,
  LayoutTemplate,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { boundsOf } from "@/frontend/lib/board-geometry";
import { around } from "@/frontend/lib/board-guides";
import { TEMPLATES, type Template } from "@/frontend/lib/board-templates";
import Shape from "./Shape";

const RECENT_KEY = "cs-recent-templates";

function readRecentNames(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function recordRecentName(name: string) {
  try {
    const next = [name, ...readRecentNames().filter((n) => n !== name)].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore blocked storage
  }
}

function Preview({
  template,
  className,
}: {
  template: Template;
  className: string;
}) {
  const b = useMemo(() => {
    if (template.elements.length === 0) return { x: 0, y: 0, w: 400, h: 300 };
    return around(template.elements.map(boundsOf));
  }, [template]);

  const pad = Math.max(b.w, b.h) * 0.04 + 12;

  return (
    <svg
      aria-hidden="true"
      viewBox={`${b.x - pad} ${b.y - pad} ${Math.max(b.w, 40) + pad * 2} ${Math.max(b.h, 40) + pad * 2}`}
      className={`w-full ${className}`}
      preserveAspectRatio="xMidYMid meet"
    >
      {template.elements.map((element) => (
        <Shape key={element.id} roomId="" element={element} />
      ))}
    </svg>
  );
}

export default function TemplateGallery({
  onUse,
  onClose,
}: {
  onUse: (template: Template) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [chosen, setChosen] = useState<Template>(
    TEMPLATES.find((t) => t.featured) ?? TEMPLATES[0]
  );
  const [recentNames] = useState<string[]>(() => readRecentNames());

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const categoryList = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of TEMPLATES) {
      counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, []);

  const featuredCount = useMemo(
    () => TEMPLATES.filter((t) => t.featured).length,
    []
  );

  const recentTemplates = useMemo(
    () =>
      recentNames
        .map((n) => TEMPLATES.find((t) => t.name === n))
        .filter((t): t is Template => Boolean(t)),
    [recentNames]
  );

  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    return TEMPLATES.filter((t) => {
      if (category === "Featured" && !t.featured) return false;
      if (category === "Recent" && !recentNames.includes(t.name)) return false;
      if (
        category !== "All" &&
        category !== "Featured" &&
        category !== "Recent" &&
        t.category !== category
      ) {
        return false;
      }
      if (!words) return true;
      return `${t.name} ${t.description} ${t.category}`
        .toLowerCase()
        .includes(words);
    });
  }, [category, search, recentNames]);

  function handleUse(template: Template) {
    recordRecentName(template.name);
    onUse(template);
  }

  if (typeof document === "undefined") return null;

  // Rendered via React portal directly on document.body with z-[100] so it always
  // sits cleanly above RoomPage (z-50), ToolRail (z-[3]), backdrop-blur, video tiles and chat.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#292333]/45 p-3 backdrop-blur-[4px] sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="CoSpace Template Gallery"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[min(52rem,92dvh)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#E8E0EF] bg-[#F5F0FA] text-[#292333] shadow-[0_32px_80px_-16px_rgba(41,35,51,0.42)]"
      >
        {/* Top bar */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E8E0EF] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
              <LayoutTemplate className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight text-[#292333]">
                Template Gallery
              </h2>
              <p className="text-[11px] text-[#756B80]">
                {TEMPLATES.length} ready-made editable frameworks for CoSpace
              </p>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2 sm:max-w-md">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#756B80]"
                aria-hidden="true"
              />
              <input
                autoFocus
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates by name or topic..."
                aria-label="Search templates"
                className="cs-input h-9 bg-[#FAF7FD] py-1.5 pl-9 text-sm"
              />
            </div>
            <button
              type="button"
              aria-label="Close template gallery"
              onClick={onClose}
              className="rounded-xl border border-[#E8E0EF] bg-white p-2 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Main 3-part body: Category Sidebar | Grid | Preview Inspector */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Category Sidebar (horizontal strip on < lg) */}
          <aside className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#E8E0EF] bg-white/80 p-2.5 lg:w-56 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-3">
            {[
              { key: "All", label: "All Templates", count: TEMPLATES.length, icon: Layers },
              ...(featuredCount > 0
                ? [{ key: "Featured", label: "Featured", count: featuredCount, icon: Sparkles }]
                : []),
              ...(recentTemplates.length > 0
                ? [{ key: "Recent", label: "Recently Used", count: recentTemplates.length, icon: Clock }]
                : []),
            ].map((item) => {
              const Icon = item.icon;
              const active = category === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(item.key)}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#6D4B83] text-white shadow-[0_2px_8px_-2px_rgba(109,75,131,0.45)]"
                      : "text-[#292333] hover:bg-[#EEE7F6]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[#F5F0FA] text-[#756B80]"
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}

            <div className="my-1 hidden border-t border-[#E8E0EF] lg:block" />

            {categoryList.map(({ name, count }) => {
              const active = category === name;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(name)}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#EEE7F6] font-semibold text-[#492F5B]"
                      : "text-[#756B80] hover:bg-[#FAF7FD] hover:text-[#292333]"
                  }`}
                >
                  <span className="truncate whitespace-nowrap lg:whitespace-normal">
                    {name}
                  </span>
                  <span className="shrink-0 rounded-full bg-[#F5F0FA] px-1.5 py-0.5 text-[10px] text-[#756B80]">
                    {count}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Center Large Preview Cards Grid */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-[#756B80]">
                Showing {shown.length}{" "}
                {shown.length === 1 ? "template" : "templates"}
                {category !== "All" ? ` in ${category}` : ""}
              </p>
              {(search || category !== "All") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategory("All");
                  }}
                  className="text-xs font-semibold text-[#6D4B83] hover:underline"
                >
                  Reset filters
                </button>
              )}
            </div>

            {shown.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D7C9E4] bg-white/70 px-6 py-16 text-center">
                <LayoutTemplate className="h-8 w-8 text-[#BDA6D3]" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-[#292333]">
                  No templates match &ldquo;{search}&rdquo;
                </p>
                <p className="mt-1 text-xs text-[#756B80]">
                  Try another search keyword or switch categories.
                </p>
              </div>
            ) : (
              <ul className="grid gap-3.5 sm:grid-cols-2">
                {shown.map((t) => {
                  const selected = chosen === t;
                  return (
                    <li key={`${t.category}:${t.name}`}>
                      <div
                        role="button"
                        tabIndex={0}
                        aria-pressed={selected}
                        onClick={() => setChosen(t)}
                        onDoubleClick={() => handleUse(t)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setChosen(t);
                          }
                        }}
                        className={`group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white text-left transition-all ${
                          selected
                            ? "border-[#6D4B83] ring-2 ring-[#6D4B83]/25 shadow-[0_8px_24px_-8px_rgba(109,75,131,0.25)]"
                            : "border-[#E8E0EF] hover:border-[#BDA6D3] hover:shadow-[0_6px_18px_-8px_rgba(41,35,51,0.14)]"
                        }`}
                      >
                        <div className="relative border-b border-[#E8E0EF] bg-[#FAF7FD] p-3">
                          {t.featured && (
                            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#6D4B83] px-2 py-0.5 text-[10px] font-semibold text-white">
                              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                              Featured
                            </span>
                          )}
                          <Preview template={t} className="h-32 sm:h-36" />
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-3.5">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6D4B83]">
                              {t.category}
                            </p>
                            <h3 className="mt-0.5 truncate text-sm font-bold text-[#292333]">
                              {t.name}
                            </h3>
                            <p className="mt-1 line-clamp-2 text-xs leading-4 text-[#756B80]">
                              {t.description}
                            </p>
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-[#E8E0EF] pt-2.5">
                            <span className="text-[10px] text-[#756B80]">
                              {t.elements.length} editable items
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUse(t);
                              }}
                              className="rounded-lg bg-[#EEE7F6] px-2.5 py-1 text-[11px] font-semibold text-[#492F5B] transition-colors hover:bg-[#6D4B83] hover:text-white"
                            >
                              Use
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right Large Preview Inspector */}
          <aside className="flex shrink-0 flex-col border-t border-[#E8E0EF] bg-white p-4 sm:p-5 lg:w-80 lg:border-l lg:border-t-0">
            <div className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-3">
              <Preview template={chosen} className="h-44 sm:h-52 lg:h-56" />
            </div>

            <div className="mt-4 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#EEE7F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#6D4B83]">
                  {chosen.category}
                </span>
                {chosen.featured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F4ECFA] px-2 py-0.5 text-[10px] font-semibold text-[#6D4B83]">
                    <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                    Featured
                  </span>
                )}
              </div>

              <h3 className="mt-2.5 text-lg font-bold text-[#292333]">
                {chosen.name}
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-[#756B80]">
                {chosen.description}
              </p>
              <p className="mt-3 text-xs text-[#756B80]">
                Includes{" "}
                <strong className="font-semibold text-[#292333]">
                  {chosen.elements.length}
                </strong>{" "}
                fully editable shapes, notes and labels. Inserted safely without
                overlapping existing work.
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleUse(chosen)}
              className="mt-4 h-11 w-full rounded-xl bg-[#6D4B83] text-sm font-semibold text-white shadow-[0_3px_12px_-2px_rgba(109,75,131,0.45)] transition-colors hover:bg-[#5A3C6E]"
            >
              Use Template
            </button>
          </aside>
        </div>
      </div>
    </div>,
    document.body
  );
}
