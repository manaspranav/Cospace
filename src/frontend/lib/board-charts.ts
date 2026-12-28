import type { ChartDatum, ChartElement, ChartType } from "@/shared/validation/board";

export const CHART_PALETTE = [
  "#6D4B83", // CoSpace Plum
  "#9B7CB5", // Deep Lavender
  "#48548C", // Indigo
  "#2E6F68", // Deep Teal
  "#C78B35", // Warm Amber
  "#9E4862", // Muted Rose
  "#5D738E", // Slate Blue
  "#BDA6D3", // Soft Lavender
];

export const CHART_TYPES: { id: ChartType; label: string; description: string }[] = [
  { id: "pie", label: "Pie", description: "Show proportions of a whole." },
  { id: "doughnut", label: "Doughnut", description: "Pie chart with centre total." },
  { id: "bar", label: "Vertical Bar", description: "Compare values side by side." },
  { id: "horizontalBar", label: "Horizontal Bar", description: "Compare ranked labels easily." },
  { id: "line", label: "Line", description: "Track trends over ordered points." },
  { id: "area", label: "Area", description: "Filled trend curve over time." },
];

export function defaultChartData(chartType: ChartType): ChartDatum[] {
  if (chartType === "pie" || chartType === "doughnut") {
    return [
      { label: "Development", value: 40, color: CHART_PALETTE[0] },
      { label: "Design", value: 25, color: CHART_PALETTE[1] },
      { label: "Testing", value: 20, color: CHART_PALETTE[2] },
      { label: "Research", value: 15, color: CHART_PALETTE[3] },
    ];
  }
  if (chartType === "line" || chartType === "area") {
    return [
      { label: "Week 1", value: 18, color: CHART_PALETTE[0] },
      { label: "Week 2", value: 32, color: CHART_PALETTE[0] },
      { label: "Week 3", value: 28, color: CHART_PALETTE[0] },
      { label: "Week 4", value: 46, color: CHART_PALETTE[0] },
      { label: "Week 5", value: 64, color: CHART_PALETTE[0] },
    ];
  }
  return [
    { label: "Team A", value: 42, color: CHART_PALETTE[0] },
    { label: "Team B", value: 68, color: CHART_PALETTE[1] },
    { label: "Team C", value: 53, color: CHART_PALETTE[2] },
    { label: "Team D", value: 31, color: CHART_PALETTE[3] },
  ];
}

export function defaultChartTitle(chartType: ChartType): string {
  switch (chartType) {
    case "pie":
      return "Project Time Split";
    case "doughnut":
      return "Effort Breakdown";
    case "bar":
      return "Sprint Progress";
    case "horizontalBar":
      return "Feature Priority Scores";
    case "line":
      return "Weekly Activity";
    case "area":
      return "Growth Over Time";
  }
}

export function formatChartNumber(n: number): string {
  if (!Number.isFinite(n)) return "0";
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (Math.abs(n) >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
}

export type PieSlice = {
  label: string;
  value: number;
  color: string;
  percent: number;
  startAngle: number; // radians
  endAngle: number; // radians
};

// Negative values are clamped to 0 for pie/doughnut proportions so math never breaks.
export function computePieSlices(data: ChartDatum[]): { total: number; slices: PieSlice[] } {
  const safe = data.map((d) => ({
    ...d,
    value: Number.isFinite(d.value) && d.value > 0 ? d.value : 0,
  }));
  const total = safe.reduce((sum, d) => sum + d.value, 0);

  if (total <= 0) {
    return {
      total: 0,
      slices: safe.map((d) => ({
        ...d,
        percent: 0,
        startAngle: -Math.PI / 2,
        endAngle: -Math.PI / 2,
      })),
    };
  }

  let angle = -Math.PI / 2;
  const slices = safe.map((d) => {
    const ratio = d.value / total;
    const sweep = ratio * Math.PI * 2;
    const startAngle = angle;
    const endAngle = angle + sweep;
    angle = endAngle;
    return {
      label: d.label,
      value: d.value,
      color: d.color,
      percent: ratio * 100,
      startAngle,
      endAngle,
    };
  });

  return { total, slices };
}

// Builds an SVG arc path for a pie or doughnut slice. Handles full 360-degree single slices safely.
export function arcPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = endAngle - startAngle;
  if (sweep <= 0.0001) return "";

  const isFullCircle = sweep >= Math.PI * 2 - 0.0001;
  if (isFullCircle) {
    if (innerR <= 0) {
      return `M ${cx} ${cy - outerR} A ${outerR} ${outerR} 0 1 1 ${cx} ${cy + outerR} A ${outerR} ${outerR} 0 1 1 ${cx} ${cy - outerR} Z`;
    }
    return [
      `M ${cx} ${cy - outerR}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${cy + outerR}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${cy - outerR} Z`,
      `M ${cx} ${cy - innerR}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${cy + innerR}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${cy - innerR} Z`,
    ].join(" ");
  }

  const x1 = cx + Math.cos(startAngle) * outerR;
  const y1 = cy + Math.sin(startAngle) * outerR;
  const x2 = cx + Math.cos(endAngle) * outerR;
  const y2 = cy + Math.sin(endAngle) * outerR;
  const largeArc = sweep > Math.PI ? 1 : 0;

  if (innerR <= 0) {
    return `M ${cx} ${cy} L ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} Z`;
  }

  const ix1 = cx + Math.cos(endAngle) * innerR;
  const iy1 = cy + Math.sin(endAngle) * innerR;
  const ix2 = cx + Math.cos(startAngle) * innerR;
  const iy2 = cy + Math.sin(startAngle) * innerR;

  return [
    `M ${x1} ${y1}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2}`,
    `L ${ix1} ${iy1}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2}`,
    "Z",
  ].join(" ");
}

// Computes safe min/max range & nice axis ticks for bar/line/area charts.
export function computeAxisScale(
  data: ChartDatum[],
  tickCount = 4
): { min: number; max: number; ticks: number[] } {
  const vals = data.map((d) => (Number.isFinite(d.value) ? d.value : 0));
  const rawMin = Math.min(0, ...vals);
  const rawMax = Math.max(0, ...vals);

  if (rawMin === 0 && rawMax === 0) {
    return { min: 0, max: 10, ticks: [0, 2.5, 5, 7.5, 10] };
  }

  const range = rawMax - rawMin || 1;
  const roughStep = range / tickCount;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const residual = roughStep / magnitude;
  const niceFactor = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
  const step = niceFactor * magnitude;

  const min = Math.floor(rawMin / step) * step;
  const max = Math.ceil(rawMax / step) * step;
  const ticks: number[] = [];
  for (let v = min; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  return { min, max, ticks };
}

export function createStarterChart(
  id: string,
  chartType: ChartType,
  x = 0,
  y = 0
): ChartElement {
  return {
    id,
    type: "chart",
    chartType,
    title: defaultChartTitle(chartType),
    data: defaultChartData(chartType),
    color: "#292333",
    background: "#FFFFFF",
    x,
    y,
    w: 460,
    h: 320,
    showLabels: true,
    showPercentages: true,
    showLegend: true,
    showValues: true,
    showGrid: true,
    innerRadius: 0.56,
  };
}
