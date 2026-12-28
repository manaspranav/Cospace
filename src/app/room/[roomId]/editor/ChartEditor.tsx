"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BarChart3, Plus, Trash2, X } from "lucide-react";
import {
  CHART_PALETTE,
  CHART_TYPES,
  computePieSlices,
  defaultChartData,
  defaultChartTitle,
  formatChartNumber,
} from "@/frontend/lib/board-charts";
import type { ChartDatum, ChartElement, ChartType } from "@/shared/validation/board";
import ChartView from "./ChartView";

export type ChartDraft = Omit<ChartElement, "id" | "x" | "y" | "w" | "h">;

interface EditorRow extends ChartDatum {
  rowId: string;
  valueText: string;
}

function parseNumericInput(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === "-.") {
    return 0;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : 0;
}

function toEditorRows(items: ChartDatum[], prefix: string): EditorRow[] {
  return items.map((item, i) => ({
    ...item,
    rowId: `${prefix}-${i}`,
    valueText: Number.isFinite(item.value) ? String(item.value) : "",
  }));
}

export default function ChartEditor({
  initial,
  isEditing,
  onSave,
  onClose,
}: {
  initial?: ChartElement;
  isEditing?: boolean;
  onSave: (draft: ChartDraft) => void;
  onClose: () => void;
}) {
  const [chartType, setChartType] = useState<ChartType>(initial?.chartType ?? "pie");
  const [title, setTitle] = useState(initial?.title ?? defaultChartTitle("pie"));
  const [rows, setRows] = useState<EditorRow[]>(() =>
    toEditorRows(
      initial?.data?.length ? initial.data : defaultChartData("pie"),
      "init"
    )
  );
  const nextRowIdRef = useRef(0);
  const onCloseRef = useRef(onClose);
  const [showLabels, setShowLabels] = useState(initial?.showLabels ?? true);
  const [showPercentages, setShowPercentages] = useState(initial?.showPercentages ?? true);
  const [showLegend, setShowLegend] = useState(initial?.showLegend ?? true);
  const [showValues, setShowValues] = useState(initial?.showValues ?? true);
  const [showGrid, setShowGrid] = useState(initial?.showGrid ?? true);
  const [innerRadius, setInnerRadius] = useState(initial?.innerRadius ?? 0.56);
  const [xAxisLabel, setXAxisLabel] = useState(initial?.xAxisLabel ?? "");
  const [yAxisLabel, setYAxisLabel] = useState(initial?.yAxisLabel ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const data: ChartDatum[] = rows.map(({ label, value, color }) => ({
    label,
    value,
    color,
  }));

  const isRadial = chartType === "pie" || chartType === "doughnut";
  const { total, slices } = computePieSlices(data);

  function switchType(nextType: ChartType) {
    setChartType(nextType);
    if (!isEditing) {
      setTitle(defaultChartTitle(nextType));
      const batch = nextRowIdRef.current++;
      setRows(toEditorRows(defaultChartData(nextType), `type-${batch}`));
    }
  }

  function updateRow(rowId: string, patch: Partial<EditorRow>) {
    setRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row))
    );
  }

  function addRow() {
    setRows((prev) => {
      if (prev.length >= 24) return prev;
      const idx = prev.length;
      const id = nextRowIdRef.current++;
      return [
        ...prev,
        {
          rowId: `added-${id}`,
          label: `Item ${idx + 1}`,
          value: 10,
          valueText: "10",
          color: CHART_PALETTE[idx % CHART_PALETTE.length],
        },
      ];
    });
  }

  function removeRow(rowId: string) {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((row) => row.rowId !== rowId)));
  }

  function handleSubmit() {
    const cleaned: ChartDatum[] = rows.map((row, i) => ({
      label: row.label.trim().slice(0, 40) || `Item ${i + 1}`,
      value: parseNumericInput(row.valueText),
      color: /^#[0-9a-fA-F]{6}$/.test(row.color)
        ? row.color
        : CHART_PALETTE[i % CHART_PALETTE.length],
    }));

    if (cleaned.length === 0) {
      setError("Add at least one data point.");
      return;
    }

    onSave({
      type: "chart",
      chartType,
      title: title.trim().slice(0, 120) || undefined,
      data: cleaned,
      color: "#292333",
      background: "#FFFFFF",
      showLabels,
      showPercentages,
      showLegend,
      showValues,
      showGrid,
      innerRadius,
      xAxisLabel: xAxisLabel.trim().slice(0, 120) || undefined,
      yAxisLabel: yAxisLabel.trim().slice(0, 120) || undefined,
    });
  }

  const previewElement: ChartElement = {
    id: "preview",
    type: "chart",
    chartType,
    title,
    data,
    color: "#292333",
    background: "#FFFFFF",
    x: 0,
    y: 0,
    w: 480,
    h: 320,
    showLabels,
    showPercentages,
    showLegend,
    showValues,
    showGrid,
    innerRadius,
    xAxisLabel: xAxisLabel || undefined,
    yAxisLabel: yAxisLabel || undefined,
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#292333]/45 p-3 backdrop-blur-[4px] sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? "Edit chart" : "Create chart"}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[min(50rem,92dvh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E8E0EF] bg-[#F5F0FA] text-[#292333] shadow-[0_32px_80px_-16px_rgba(41,35,51,0.42)]"
      >
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E8E0EF] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EEE7F6] text-[#6D4B83]">
              <BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight text-[#292333]">
                {isEditing ? "Edit Chart Data" : "Charts & Data"}
              </h2>
              <p className="text-[11px] text-[#756B80]">
                Enter numbers and watch percentages and bars update live.
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close chart editor"
            onClick={onClose}
            className="rounded-xl border border-[#E8E0EF] bg-white p-2 text-[#756B80] transition-colors hover:bg-[#EEE7F6] hover:text-[#292333]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Chart type selector strip */}
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-[#E8E0EF] bg-white/85 px-4 py-2.5">
          {CHART_TYPES.map((t) => {
            const active = chartType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => switchType(t.id)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-[#6D4B83] text-white shadow-[0_2px_8px_-2px_rgba(109,75,131,0.45)]"
                    : "bg-[#FAF7FD] text-[#292333] ring-1 ring-[#E8E0EF] hover:bg-[#EEE7F6]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Main body: Left data editor | Right live preview */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Data Editor */}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-5">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="chart-title"
                  className="block text-xs font-semibold text-[#292333]"
                >
                  Chart Title
                </label>
                <input
                  id="chart-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Project Time Allocation"
                  className="cs-input mt-1.5 bg-white px-3 py-2 text-sm text-[#292333] caret-[#6D4B83] placeholder:text-[#9A8FA6]"
                />
              </div>

              {/* Editable data rows */}
              <div className="rounded-2xl border border-[#E8E0EF] bg-white p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#292333]">
                    Data Points ({rows.length}/24)
                  </span>
                  {isRadial && (
                    <span className="rounded-full bg-[#EEE7F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#6D4B83]">
                      Total: {formatChartNumber(total)}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {rows.map((row, idx) => {
                    const pct = slices[idx]?.percent ?? 0;
                    return (
                      <div key={row.rowId} className="flex min-w-0 items-center gap-2">
                        <input
                          type="color"
                          aria-label={`Color for ${row.label || `item ${idx + 1}`}`}
                          value={row.color}
                          onChange={(e) => updateRow(row.rowId, { color: e.target.value })}
                          className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-[#E8E0EF] bg-white p-0.5"
                        />
                        <input
                          type="text"
                          maxLength={40}
                          aria-label={`Label ${idx + 1}`}
                          value={row.label}
                          onChange={(e) => updateRow(row.rowId, { label: e.target.value })}
                          placeholder="Label"
                          className="cs-input min-w-0 flex-1 bg-white px-2.5 py-1.5 text-xs text-[#292333] caret-[#6D4B83] opacity-100 placeholder:text-[#9A8FA6]"
                        />
                        <input
                          type="number"
                          step="any"
                          inputMode="decimal"
                          aria-label={`Value for ${row.label || `item ${idx + 1}`}`}
                          value={row.valueText}
                          onChange={(e) => {
                            const raw = e.target.value;
                            updateRow(row.rowId, {
                              valueText: raw,
                              value: parseNumericInput(raw),
                            });
                          }}
                          placeholder="0"
                          className="cs-input w-20 shrink-0 bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#292333] caret-[#6D4B83] opacity-100 placeholder:text-[#9A8FA6] sm:w-24"
                        />
                        {isRadial && (
                          <span className="w-11 shrink-0 text-right text-[11px] font-semibold text-[#6D4B83]">
                            {total > 0 ? `${Math.round(pct)}%` : "0%"}
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={rows.length <= 1}
                          aria-label={`Remove ${row.label || `item ${idx + 1}`}`}
                          onClick={() => removeRow(row.rowId)}
                          className="shrink-0 rounded-lg p-1.5 text-[#756B80] transition-colors hover:bg-[#FBF1F3] hover:text-[#943449] disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={rows.length >= 24}
                  onClick={addRow}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#BDA6D3] bg-[#FAF7FD] px-3 py-1.5 text-xs font-semibold text-[#6D4B83] transition-colors hover:bg-[#EEE7F6] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add {isRadial ? "slice" : "data point"}
                </button>
              </div>

              {/* Display options */}
              <div className="rounded-2xl border border-[#E8E0EF] bg-white p-4">
                <p className="mb-2.5 text-xs font-semibold text-[#292333]">
                  Display Options
                </p>
                <div className="flex flex-wrap gap-x-5 gap-y-2.5 text-xs text-[#292333]">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={showLabels}
                      onChange={(e) => setShowLabels(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#6D4B83]"
                    />
                    Show labels
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={showValues}
                      onChange={(e) => setShowValues(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#6D4B83]"
                    />
                    Show values
                  </label>
                  {isRadial ? (
                    <>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={showPercentages}
                          onChange={(e) => setShowPercentages(e.target.checked)}
                          className="h-3.5 w-3.5 rounded accent-[#6D4B83]"
                        />
                        Show percentages
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={showLegend}
                          onChange={(e) => setShowLegend(e.target.checked)}
                          className="h-3.5 w-3.5 rounded accent-[#6D4B83]"
                        />
                        Show legend
                      </label>
                    </>
                  ) : (
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={showGrid}
                        onChange={(e) => setShowGrid(e.target.checked)}
                        className="h-3.5 w-3.5 rounded accent-[#6D4B83]"
                      />
                      Show grid
                    </label>
                  )}
                </div>

                {chartType === "doughnut" && (
                  <label className="mt-3 block text-xs font-medium text-[#756B80]">
                    Inner radius: {Math.round(innerRadius * 100)}%
                    <input
                      type="range"
                      min={0.25}
                      max={0.75}
                      step={0.05}
                      value={innerRadius}
                      onChange={(e) => setInnerRadius(Number(e.target.value))}
                      className="mt-1 block w-full accent-[#6D4B83]"
                    />
                  </label>
                )}

                {!isRadial && chartType !== "horizontalBar" && (
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="X-axis label (optional)"
                      value={xAxisLabel}
                      onChange={(e) => setXAxisLabel(e.target.value)}
                      className="cs-input bg-white px-2.5 py-1.5 text-xs text-[#292333] caret-[#6D4B83] opacity-100 placeholder:text-[#9A8FA6]"
                    />
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="Y-axis label (optional)"
                      value={yAxisLabel}
                      onChange={(e) => setYAxisLabel(e.target.value)}
                      className="cs-input bg-white px-2.5 py-1.5 text-xs text-[#292333] caret-[#6D4B83] opacity-100 placeholder:text-[#9A8FA6]"
                    />
                  </div>
                )}
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#EAC4CD] bg-[#FBF1F3] px-3 py-2 text-xs font-medium text-[#943449]"
                >
                  {error}
                </p>
              )}
            </div>
          </div>

          {/* Right Live Preview Panel */}
          <aside className="flex shrink-0 flex-col justify-between gap-4 border-t border-[#E8E0EF] bg-white p-5 lg:w-[27rem] lg:border-l lg:border-t-0">
            <div>
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#756B80]">
                Live Preview
              </p>
              <div className="rounded-2xl border border-[#E8E0EF] bg-[#FAF7FD] p-3">
                <svg
                  viewBox="-6 -6 492 332"
                  className="w-full"
                  aria-label="Chart live preview"
                >
                  <ChartView element={previewElement} />
                </svg>
              </div>
              {isRadial && data.some((d) => d.value < 0) && (
                <p className="mt-2 text-xs text-[#943449]">
                  Negative values are treated as 0 in pie and doughnut charts.
                </p>
              )}
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-[#E8E0EF] bg-white px-4 py-2.5 text-sm font-medium text-[#292333] hover:bg-[#EEE7F6]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="flex-1 rounded-xl bg-[#6D4B83] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_3px_12px_-2px_rgba(109,75,131,0.45)] transition-colors hover:bg-[#5A3C6E]"
              >
                {isEditing ? "Save Changes" : "Insert Chart"}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>,
    document.body
  );
}
