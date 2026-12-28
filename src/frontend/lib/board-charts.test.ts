import { describe, expect, it } from "vitest";
import { saveBoardSchema } from "@/shared/validation/board";
import {
  arcPath,
  computeAxisScale,
  computePieSlices,
  createStarterChart,
  defaultChartData,
  formatChartNumber,
} from "./board-charts";

describe("board-charts", () => {
  it("computes accurate totals and percentages for pie/doughnut", () => {
    const { total, slices } = computePieSlices([
      { label: "Development", value: 40, color: "#6D4B83" },
      { label: "Design", value: 25, color: "#9B7CB5" },
      { label: "Testing", value: 20, color: "#48548C" },
      { label: "Research", value: 15, color: "#2E6F68" },
    ]);
    expect(total).toBe(100);
    expect(slices.map((s) => Math.round(s.percent))).toEqual([40, 25, 20, 15]);
  });

  it("handles zero totals and negative values safely without NaN", () => {
    const { total, slices } = computePieSlices([
      { label: "A", value: 0, color: "#6D4B83" },
      { label: "B", value: -5, color: "#9B7CB5" },
    ]);
    expect(total).toBe(0);
    expect(slices.every((s) => s.percent === 0)).toBe(true);
    expect(arcPath(100, 100, 50, 0, slices[0].startAngle, slices[0].endAngle)).toBe("");
  });

  it("renders a full circle path when one slice has 100%", () => {
    const { slices } = computePieSlices([{ label: "Only", value: 10, color: "#6D4B83" }]);
    const d = arcPath(100, 100, 50, 0, slices[0].startAngle, slices[0].endAngle);
    expect(d).toContain("A 50 50");
    expect(d).toContain("Z");
  });

  it("computes safe axis scales for positive, zero, and negative ranges", () => {
    const zero = computeAxisScale([{ label: "A", value: 0, color: "#6D4B83" }]);
    expect(zero.max).toBeGreaterThan(0);

    const mixed = computeAxisScale([
      { label: "A", value: -12, color: "#6D4B83" },
      { label: "B", value: 38, color: "#6D4B83" },
    ]);
    expect(mixed.min).toBeLessThanOrEqual(-12);
    expect(mixed.max).toBeGreaterThanOrEqual(38);
  });

  it("validates every starter chart type with saveBoardSchema", () => {
    for (const type of ["pie", "doughnut", "bar", "horizontalBar", "line", "area"] as const) {
      const chart = createStarterChart(`chart-${type}`, type, 10, 20);
      expect(saveBoardSchema.safeParse({ elements: [chart], version: 0 }).success).toBe(true);
      expect(defaultChartData(type).length).toBeGreaterThan(0);
    }
  });

  it("formats compact numbers cleanly", () => {
    expect(formatChartNumber(42)).toBe("42");
    expect(formatChartNumber(12.5)).toBe("12.5");
    expect(formatChartNumber(15000)).toBe("15k");
    expect(formatChartNumber(2_500_000)).toBe("2.5M");
  });
});
