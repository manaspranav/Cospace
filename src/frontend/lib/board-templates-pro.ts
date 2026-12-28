import type { BoardElement } from "@/shared/validation/board";
import type { Template } from "./board-templates";

// Original layouts built only from native objects, so every part stays editable.
let count = 0;
const id = () => `p${count++}`;
const INK = "#1F2933";
const WHITE = "#FFFFFF";
type Look = { fill?: string; color?: string; size?: number; bold?: boolean; align?: "left" | "center"; shape?: "rounded" | "ellipse" | "rectangle" };

const box = (x: number, y: number, w: number, h: number, text = "", look: Look = {}): BoardElement => ({
  id: id(), type: "rect", shape: look.shape ?? "rounded", color: look.fill ?? WHITE, fill: look.fill, width: 0, x, y, w, h,
  text, textColor: look.color ?? INK, size: look.size ?? 14, bold: look.bold, align: look.align,
});
const line = (points: [number, number][], color = "#66727F", extra: { endArrow?: boolean; dashed?: boolean; width?: number } = {}): BoardElement => ({
  id: id(), type: "path", color, width: 2, points, ...extra,
});
const to = (...points: [number, number][]) => line(points, "#66727F", { endArrow: true });

// A coloured service icon with its name underneath.
const node = (x: number, y: number, icon: string, name: string, fill: string) => [
  box(x, y, 64, 64, icon, { fill, size: 28 }),
  box(x - 33, y + 68, 130, 38, name, { size: 13, bold: true }),
];
// A dashed boundary with a title, like a network zone.
const zone = (x: number, y: number, w: number, h: number, name: string, color: string) => [
  line([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], color, { dashed: true }),
  box(x + 12, y + 8, 200, 24, name, { color, bold: true, align: "left" }),
];

const aws: BoardElement[] = [
  box(0, 0, 700, 44, "AWS web application architecture", { size: 24, bold: true, align: "left" }),
  ...zone(190, 230, 700, 500, "☁️ VPC", "#2563EB"),
  ...zone(230, 270, 500, 140, "Auto Scaling group (public subnet)", "#D97706"),
  ...zone(230, 440, 500, 140, "Services (private subnet)", "#2563EB"),
  ...zone(230, 610, 500, 100, "Data", "#475569"),
  ...node(20, 80, "👥", "Users", "#E2E8F0"),
  ...node(250, 80, "🧭", "Route 53 DNS", "#E9D5FF"),
  ...node(480, 80, "🌐", "CloudFront CDN", "#E9D5FF"),
  ...node(940, 80, "🪣", "S3 static assets", "#BBF7D0"),
  ...node(760, 270, "⚖️", "Load balancer", "#DDD6FE"),
  ...[0, 1, 2].flatMap((i) => node(280 + i * 170, 300, "🖥️", "EC2 instance", "#FED7AA")),
  ...["User service", "Order service", "Payment service"].flatMap((name, i) => node(280 + i * 170, 470, "📦", name, "#BFDBFE")),
  ...[0, 1, 2].map((i) => box(280 + i * 170, 638, 64, 58, "🗄️", { fill: "#BFDBFE", size: 26 })),
  ...node(760, 470, "🛢️", "RDS primary", "#BFDBFE"),
  ...node(760, 610, "🛢️", "Read replica", "#DBEAFE"),
  ...node(40, 470, "λ", "Lambda", "#FDBA74"),
  ...node(40, 610, "📨", "SQS queue", "#FBCFE8"),
  to([90, 112], [244, 112]), to([320, 112], [474, 112]), to([550, 112], [934, 112]),
  to([792, 112], [792, 266]), to([756, 340], [732, 340]), to([480, 410], [480, 438]), to([480, 580], [480, 608]),
  to([732, 502], [756, 502]), to([792, 578], [792, 606]),
  line([[230, 502], [110, 502]], "#66727F", { endArrow: true, dashed: true }),
  line([[230, 540], [170, 540], [170, 642], [110, 642]], "#66727F", { endArrow: true, dashed: true }),
  box(0, 750, 420, 30, "Solid: request flow.  Dashed: asynchronous work.", { align: "left", size: 13 }),
];

const block = (x: number, y: number, w: number, h: number, fill: string, title: string, hint: string) => [
  box(x, y, w, h, "", { fill }),
  box(x + 8, y + 10, w - 16, 60, title, { size: 17, bold: true, align: "left" }),
  box(x + 8, y + 72, w - 16, Math.min(h - 80, 132), hint, { align: "left" }),
];

const canvas: BoardElement[] = [
  box(0, 0, 1000, 60, "Business Model Canvas & Strategy", { size: 36, bold: true, align: "left" }),
  ...block(0, 80, 188, 440, "#FFD1D1", "🤝 Key partners", "Who helps you succeed?\n• Suppliers\n• Advisors"),
  ...block(203, 80, 188, 212, "#FCEBDD", "⏱️ Key activities", "• Create\n• Deliver\n• Support"),
  ...block(203, 308, 188, 212, "#FFF3BF", "🌱 Key resources", "• People\n• Technology\n• Funding"),
  ...block(406, 80, 188, 440, "#DCFCE7", "💎 Value proposition", "What value do you create?\n• Problems solved\n• Needs met"),
  ...block(609, 80, 188, 212, "#E8F0FF", "💬 Customer relationships", "• Personal support\n• Community"),
  ...block(609, 308, 188, 212, "#C7BFFA", "📍 Channels", "• Website\n• Social media\n• Events"),
  ...block(812, 80, 188, 440, "#D9C4F5", "🎯 Customer segments", "Who do you serve?\n• Users\n• Target groups"),
  ...block(0, 536, 492, 210, "#E8E8EA", "📉 Cost structure", "• Staff\n• Technology\n• Marketing"),
  ...block(508, 536, 492, 210, "#E8E8EA", "💰 Revenue streams", "• Sales\n• Subscriptions\n• Services"),
];

const swot: BoardElement[] = (
  [
    [0, 0, "#F43F46", "💪 Strengths", "What do we do well?"],
    [456, 0, "#F5B700", "🧩 Weaknesses", "Where do we struggle?"],
    [0, 276, "#0FB5A6", "🚀 Opportunities", "What could we use?"],
    [456, 276, "#7C55C4", "⚠️ Threats", "What could hurt us?"],
  ] as const
).flatMap(([x, y, fill, title, hint]) => [
  box(x, y, 444, 264, "", { fill }),
  box(x + 24, y + (y ? 120 : 24), 260, 40, title, { color: WHITE, size: 26, align: "left" }),
  box(x + 24, y + (y ? 168 : 72), 200, 70, hint, { color: WHITE, size: 15, align: "left" }),
]);
swot.push(
  box(330, 150, 240, 240, "", { shape: "ellipse", fill: WHITE }),
  box(350, 205, 200, 70, "SWOT", { size: 56, bold: true }),
  box(350, 280, 200, 40, "Analysis", { size: 26 })
);

const actual = [110, 130, 145];
const forecast = [155, 170, 185, 200, 215, 232];
const finance: BoardElement[] = [
  box(0, 0, 600, 44, "Budget planning and forecasting", { size: 26, bold: true, align: "left" }),
  box(0, 46, 600, 26, "All figures are examples. Replace them with your own.", { color: "#66727F", align: "left" }),
  ...([["$120,000\nRevenue to date", "#3B47E0", WHITE], ["18%\nGrowth", "#14F1CB", INK], ["$74,000\nOperating cost", "#3B47E0", WHITE], ["38%\nMargin", "#8A1CF0", WHITE]] as const).map(
    ([text, fill, color], i) => box(i * 232, 88, 216, 96, text, { fill, color, size: 22, bold: true, shape: "rectangle" })
  ),
  box(0, 204, 560, 30, "Revenue: actual and forecast", { size: 17, bold: true, align: "left" }),
  ...[...actual, ...forecast].flatMap((value, i) => [
    box(14 + i * 60, 520 - value, 34, value, "", { shape: "rectangle", fill: i < actual.length ? "#3B47E0" : "#B8F7EA" }),
    box(4 + i * 60, 526, 54, 24, ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"][i], { size: 12 }),
  ]),
  line([[31, 390], [151, 362], [271, 336], [391, 300], [511, 272]], "#8A1CF0"),
  box(584, 204, 330, 30, "Budget vs actual (example)", { size: 17, bold: true, align: "left" }),
  ...[["Item", "Budget", "Actual"], ["Salaries", "$40k", "$42k"], ["Marketing", "$15k", "$12k"], ["Technology", "$12k", "$13k"], ["Travel", "$8k", "$7k"]].flatMap((row, r) =>
    row.map((cell, c) => box(584 + c * 112, 244 + r * 46, 108, 42, cell, { shape: "rectangle", fill: r ? "#F1F3F8" : "#1F2933", color: r ? INK : WHITE, bold: !r }))
  ),
];

export const PRO_TEMPLATES: Template[] = [
  { category: "Professional Studio", name: "AWS web architecture", description: "VPC zones, services and data flow.", elements: aws },
  { category: "Professional Studio", name: "Budget dashboard", description: "Metric tiles, bar chart and budget table.", elements: finance },
  { category: "Workshop Studio", name: "Business model strategy", description: "Nine colour-coded blocks with prompts.", elements: canvas },
  { category: "Creative Canvas", name: "SWOT infographic", description: "Four bold quadrants around a centre.", elements: swot },
];
