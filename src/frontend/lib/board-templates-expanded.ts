import type { BoardElement } from "@/shared/validation/board";
import type { Template } from "./board-templates";

// Original, high-craft CoSpace templates organised across 9 categories.
// Every element is a native editable BoardElement validated by saveBoardSchema.
let seq = 0;
const id = () => `x${seq++}`;

const INK = "#292333";
const MUTED = "#6B6178";
const WHITE = "#FFFFFF";
const PLUM = "#6D4B83";
const LAVENDER = "#BDA6D3";
const LAVENDER_SOFT = "#EEE7F6";
const SLATE = "#3B4A5E";
const SLATE_SOFT = "#EBF0F6";
const TEAL = "#2E6F68";
const TEAL_SOFT = "#E3F2EF";
const AMBER = "#9A671F";
const AMBER_SOFT = "#FBF2DF";
const ROSE = "#8E445A";
const ROSE_SOFT = "#F7E9EE";
const INDIGO = "#48548C";
const INDIGO_SOFT = "#EAEDF8";

type RectShape = "rectangle" | "rounded" | "ellipse" | "diamond" | "sticky" | "pill" | "parallelogram" | "triangle";

const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  text = "",
  opts: {
    fill?: string;
    stroke?: string;
    width?: number;
    textColor?: string;
    size?: number;
    bold?: boolean;
    italic?: boolean;
    align?: "left" | "center" | "right";
    shape?: RectShape;
    rotation?: number;
  } = {}
): BoardElement => ({
  id: id(),
  type: "rect",
  shape: opts.shape ?? "rounded",
  color: opts.stroke ?? opts.fill ?? "#D7C9E4",
  fill: opts.fill,
  width: opts.width ?? (opts.stroke ? 2 : 0),
  x,
  y,
  w,
  h,
  text,
  textColor: opts.textColor ?? INK,
  size: opts.size ?? 14,
  bold: opts.bold,
  italic: opts.italic,
  align: opts.align,
  rotation: opts.rotation,
});

const txt = (
  x: number,
  y: number,
  text: string,
  opts: { size?: number; color?: string; bold?: boolean; italic?: boolean } = {}
): BoardElement => ({
  id: id(),
  type: "text",
  x,
  y,
  text,
  size: opts.size ?? 16,
  color: opts.color ?? INK,
  bold: opts.bold,
  italic: opts.italic,
});

const line = (
  points: [number, number][],
  opts: { color?: string; width?: number; endArrow?: boolean; startArrow?: boolean; dashed?: boolean } = {}
): BoardElement => ({
  id: id(),
  type: "path",
  color: opts.color ?? MUTED,
  width: opts.width ?? 2,
  points,
  endArrow: opts.endArrow,
  startArrow: opts.startArrow,
  dashed: opts.dashed,
});

const header = (w: number, title: string, subtitle: string, accent = PLUM): BoardElement[] => [
  rect(0, 0, w, 64, title, { fill: accent, textColor: WHITE, size: 24, bold: true, align: "left" }),
  rect(0, 72, w, 34, subtitle, { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1, textColor: MUTED, size: 13, align: "left" }),
];

const sectionCard = (
  x: number,
  y: number,
  w: number,
  h: number,
  heading: string,
  body: string,
  accent: string,
  tint: string
): BoardElement[] => [
  rect(x, y, w, h, "", { fill: tint, stroke: accent, width: 1 }),
  rect(x + 10, y + 10, w - 20, 34, heading, { fill: accent, textColor: WHITE, size: 14, bold: true, align: "left" }),
  rect(x + 10, y + 52, w - 20, Math.max(h - 62, 32), body, { fill: WHITE, textColor: MUTED, size: 13, align: "left" }),
];

const stickyColumn = (
  x: number,
  y: number,
  w: number,
  h: number,
  heading: string,
  accent: string,
  noteFill: string,
  notes: string[]
): BoardElement[] => [
  rect(x, y, w, h, "", { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1 }),
  rect(x, y, w, 40, heading, { fill: accent, textColor: WHITE, size: 14, bold: true }),
  ...notes.map((note, i) =>
    rect(x + 14, y + 56 + i * 102, w - 28, 90, note, {
      shape: "sticky",
      fill: noteFill,
      textColor: INK,
      size: 13,
      width: 0,
    })
  ),
];

const mk = (category: string, name: string, description: string, elements: BoardElement[], featured = false): Template => ({
  category,
  name,
  description,
  elements,
  ...(featured ? { featured: true } : {}),
});

export const EXPANDED_TEMPLATES: Template[] = [
  // ── A. BRAINSTORMING & IDEATION ──────────────────────────────────────────────
  mk("Brainstorming & Ideation", "Six Thinking Hats", "Explore a decision from six balanced perspectives.", [
    ...header(960, "Six Thinking Hats", "Examine one topic through facts, feelings, risks, benefits, creativity and process.", PLUM),
    ...sectionCard(0, 126, 308, 200, "White Hat · Facts", "What data & facts do we know?\nWhat information is missing?", SLATE, SLATE_SOFT),
    ...sectionCard(326, 126, 308, 200, "Red Hat · Feelings", "Initial gut reactions & intuition.\nNo justification needed.", ROSE, ROSE_SOFT),
    ...sectionCard(652, 126, 308, 200, "Black Hat · Caution", "Risks, obstacles & downsides.\nWhat could go wrong?", INK, "#ECEAEF"),
    ...sectionCard(0, 344, 308, 200, "Yellow Hat · Optimism", "Strengths, value & upside.\nWhy could this work well?", AMBER, AMBER_SOFT),
    ...sectionCard(326, 344, 308, 200, "Green Hat · Creativity", "New alternatives, wild ideas &\nfresh approaches to try.", TEAL, TEAL_SOFT),
    ...sectionCard(652, 344, 308, 200, "Blue Hat · Process", "Summary, next steps &\ndecision ownership.", INDIGO, INDIGO_SOFT),
  ], true),

  mk("Brainstorming & Ideation", "Lotus Blossom", "Expand a central theme into 8 sub-ideas and 64 thoughts.", [
    ...header(920, "Lotus Blossom", "Start at the centre, branch into 8 themes, then expand each outer ring.", PLUM),
    ...[
      [0, 126, "Theme 1"], [312, 126, "Theme 2"], [624, 126, "Theme 3"],
      [0, 348, "Theme 4"], [624, 348, "Theme 5"],
      [0, 570, "Theme 6"], [312, 570, "Theme 7"], [624, 570, "Theme 8"],
    ].flatMap(([x, y, label], idx) => [
      rect(x as number, y as number, 296, 204, "", { fill: idx % 2 === 0 ? LAVENDER_SOFT : SLATE_SOFT, stroke: "#D7C9E4", width: 1 }),
      rect((x as number) + 92, (y as number) + 74, 112, 56, label as string, { fill: PLUM, textColor: WHITE, size: 13, bold: true }),
      rect((x as number) + 12, (y as number) + 12, 72, 52, "Idea", { fill: WHITE, size: 11, textColor: MUTED }),
      rect((x as number) + 212, (y as number) + 12, 72, 52, "Idea", { fill: WHITE, size: 11, textColor: MUTED }),
      rect((x as number) + 12, (y as number) + 140, 72, 52, "Idea", { fill: WHITE, size: 11, textColor: MUTED }),
      rect((x as number) + 212, (y as number) + 140, 72, 52, "Idea", { fill: WHITE, size: 11, textColor: MUTED }),
    ]),
    rect(312, 348, 296, 204, "", { fill: "#FBF7FE", stroke: PLUM, width: 2 }),
    rect(376, 408, 168, 84, "Core Problem\nor Big Goal", { fill: PLUM, textColor: WHITE, size: 16, bold: true }),
  ]),

  mk("Brainstorming & Ideation", "Reverse Brainstorming", "Solve tough problems by brainstorming how to cause them.", [
    ...header(920, "Reverse Brainstorming", "Flip the challenge backwards, uncover hidden traps, then reverse each into a solution.", ROSE),
    ...stickyColumn(0, 126, 218, 420, "1. Reverse Problem", ROSE, ROSE_SOFT, ["How could we make\nthis fail badly?", "What ruins the\nexperience?"]),
    ...stickyColumn(234, 126, 218, 420, "2. Anti-Ideas", AMBER, AMBER_SOFT, ["Worst possible\nassumption", "Biggest blocker\nor friction"]),
    ...stickyColumn(468, 126, 218, 420, "3. Flip to Solutions", TEAL, TEAL_SOFT, ["Opposite of\nanti-idea #1", "Opposite of\nanti-idea #2"]),
    ...stickyColumn(702, 126, 218, 420, "4. Pick Actions", PLUM, LAVENDER_SOFT, ["Top quick win\nto try first", "Owner & target\nreview date"]),
    line([[218, 336], [234, 336]], { endArrow: true }),
    line([[452, 336], [468, 336]], { endArrow: true }),
    line([[686, 336], [702, 336]], { endArrow: true }),
  ]),

  mk("Brainstorming & Ideation", "Affinity Mapping", "Cluster messy notes into themes and actionable insights.", [
    ...header(940, "Affinity Mapping", "Collect raw observations on the left, then group similar items into named themes.", INDIGO),
    ...stickyColumn(0, 126, 220, 440, "Raw Notes", SLATE, "#F2F4F8", ["Observation 1", "User quote", "Pain point"]),
    ...stickyColumn(240, 126, 220, 440, "Theme A · Name", PLUM, LAVENDER_SOFT, ["Related note", "Related note"]),
    ...stickyColumn(480, 126, 220, 440, "Theme B · Name", TEAL, TEAL_SOFT, ["Related note", "Related note"]),
    ...stickyColumn(720, 126, 220, 440, "Theme C · Name", AMBER, AMBER_SOFT, ["Related note", "Related note"]),
  ]),

  mk("Brainstorming & Ideation", "How Might We", "Turn user pain points into clear opportunity questions.", [
    ...header(900, "How Might We (HMW)", "Reframe challenges into open, inspiring questions that unlock solutions.", PLUM),
    ...["User Problem", "HMW Question", "Possible Solution"].map((col, i) =>
      rect(i * 306, 126, 288, 42, col, { fill: [ROSE, PLUM, TEAL][i], textColor: WHITE, size: 15, bold: true })
    ),
    ...[0, 1, 2].flatMap((row) => [
      rect(0, 182 + row * 116, 288, 100, `Problem ${row + 1}:\nDescribe the friction`, { fill: ROSE_SOFT, stroke: "#E6C7D1", width: 1, align: "left", size: 13 }),
      line([[290, 232 + row * 116], [304, 232 + row * 116]], { endArrow: true }),
      rect(306, 182 + row * 116, 288, 100, "How might we...", { fill: LAVENDER_SOFT, stroke: LAVENDER, width: 1, align: "left", size: 13 }),
      line([[596, 232 + row * 116], [610, 232 + row * 116]], { endArrow: true }),
      rect(612, 182 + row * 116, 288, 100, "Idea sketch or\nexperiment to test", { fill: TEAL_SOFT, stroke: "#B3DCD6", width: 1, align: "left", size: 13 }),
    ]),
  ]),

  mk("Brainstorming & Ideation", "Impact vs Effort Matrix", "Prioritise ideas visually by value delivered vs work required.", [
    ...header(880, "Impact vs Effort Matrix", "Move idea notes into the quadrant that matches expected outcome and team effort.", PLUM),
    rect(48, 128, 404, 250, "", { fill: TEAL_SOFT, stroke: TEAL, width: 1 }),
    rect(468, 128, 404, 250, "", { fill: INDIGO_SOFT, stroke: INDIGO, width: 1 }),
    rect(48, 394, 404, 250, "", { fill: AMBER_SOFT, stroke: AMBER, width: 1 }),
    rect(468, 394, 404, 250, "", { fill: ROSE_SOFT, stroke: ROSE, width: 1 }),
    txt(68, 158, "Quick Wins · Do First", { size: 16, bold: true, color: TEAL }),
    txt(488, 158, "Big Bets · Plan Carefully", { size: 16, bold: true, color: INDIGO }),
    txt(68, 424, "Fill-Ins · Low Priority", { size: 16, bold: true, color: AMBER }),
    txt(488, 424, "Avoid · High Effort, Low Value", { size: 16, bold: true, color: ROSE }),
    rect(110, 200, 140, 96, "Idea A\nHigh impact", { shape: "sticky", fill: "#FDE68A", size: 13 }),
    rect(540, 210, 140, 96, "Idea B\nStrategic", { shape: "sticky", fill: LAVENDER_SOFT, size: 13 }),
    txt(12, 396, "Impact ↑", { size: 12, bold: true, color: MUTED }),
    txt(412, 670, "Effort →", { size: 13, bold: true, color: MUTED }),
  ], true),

  mk("Brainstorming & Ideation", "Starbursting", "Stress-test any new idea using Who, What, Where, When, Why and How.", [
    ...header(920, "Starbursting", "Generate key questions around your idea before jumping into answers.", PLUM),
    rect(340, 310, 240, 110, "Your Central Idea\nor Feature", { shape: "ellipse", fill: PLUM, textColor: WHITE, size: 16, bold: true }),
    ...([
      [0, 140, "WHO?", "Who uses this?\nWho builds & owns it?", INDIGO_SOFT, INDIGO, 355, 322, 260, 220],
      [340, 128, "WHAT?", "What problem does it solve?\nWhat defines success?", TEAL_SOFT, TEAL, 460, 308, 460, 240],
      [660, 140, "WHERE?", "Where will users find it?\nWhich platform?", AMBER_SOFT, AMBER, 565, 322, 660, 220],
      [0, 480, "WHEN?", "When do users need it?\nTarget launch window?", ROSE_SOFT, ROSE, 355, 408, 260, 500],
      [340, 496, "WHY?", "Why does this matter now?\nWhy choose us?", LAVENDER_SOFT, PLUM, 460, 422, 460, 494],
      [660, 480, "HOW?", "How does it work?\nHow do we measure it?", SLATE_SOFT, SLATE, 565, 408, 660, 500],
    ] as const).flatMap(([x, y, q, hint, tint, accent, x1, y1, x2, y2]) => [
      line([[x1, y1], [x2, y2]], { color: LAVENDER, endArrow: true }),
      ...sectionCard(x, y, 260, 124, q, hint, accent, tint),
    ]),
  ]),

  // ── B. BUSINESS & STRATEGY ───────────────────────────────────────────────────
  mk("Business & Strategy", "PESTLE Analysis", "Evaluate macro-environmental factors shaping your strategy.", [
    ...header(960, "PESTLE Analysis", "Map external political, economic, social, tech, legal and environmental forces.", SLATE),
    ...sectionCard(0, 126, 308, 210, "P · Political", "Regulations, government policy,\ntrade & campus rules.", INDIGO, INDIGO_SOFT),
    ...sectionCard(326, 126, 308, 210, "E · Economic", "Budgets, pricing pressure,\ninflation & funding trends.", TEAL, TEAL_SOFT),
    ...sectionCard(652, 126, 308, 210, "S · Social", "User behaviour, demographics,\nculture & expectations.", ROSE, ROSE_SOFT),
    ...sectionCard(0, 354, 308, 210, "T · Technological", "AI tools, automation, platforms\n& emerging standards.", PLUM, LAVENDER_SOFT),
    ...sectionCard(326, 354, 308, 210, "L · Legal", "Privacy laws (GDPR), licensing,\nIP & safety compliance.", SLATE, SLATE_SOFT),
    ...sectionCard(652, 354, 308, 210, "E · Environmental", "Sustainability, energy usage &\ncarbon footprint goals.", AMBER, AMBER_SOFT),
  ]),

  mk("Business & Strategy", "Value Proposition Canvas", "Align what you build directly to customer jobs, pains and gains.", [
    ...header(940, "Value Proposition Canvas", "Match products & features (left) with real customer needs (right).", PLUM),
    rect(0, 126, 444, 430, "", { fill: LAVENDER_SOFT, stroke: PLUM, width: 1.5 }),
    txt(22, 158, "Value Map (Your Product)", { size: 17, bold: true, color: PLUM }),
    ...sectionCard(18, 178, 200, 360, "Products & Services", "Core features,\nhelpers & tools\nyou offer.", PLUM, WHITE),
    ...sectionCard(230, 178, 198, 172, "Gain Creators", "How you delight\n& create value.", TEAL, TEAL_SOFT),
    ...sectionCard(230, 366, 198, 172, "Pain Relievers", "How you remove\nfriction & risk.", ROSE, ROSE_SOFT),
    line([[448, 340], [492, 340]], { color: PLUM, width: 3, startArrow: true, endArrow: true }),
    rect(496, 126, 444, 430, "", { shape: "ellipse", fill: INDIGO_SOFT, stroke: INDIGO, width: 1.5 }),
    txt(628, 166, "Customer Profile", { size: 17, bold: true, color: INDIGO }),
    ...sectionCard(568, 204, 150, 124, "Gains", "Desired outcomes\n& benefits.", TEAL, WHITE),
    ...sectionCard(728, 204, 150, 124, "Customer Jobs", "Tasks users try\nto complete.", INDIGO, WHITE),
    ...sectionCard(642, 344, 160, 128, "Pains", "Obstacles, delays\n& frustrations.", ROSE, WHITE),
  ], true),

  mk("Business & Strategy", "Competitor Analysis", "Compare competitors side-by-side across key dimensions.", [
    ...header(960, "Competitor Analysis", "Evaluate strengths, pricing, features and differentiation clearly.", INDIGO),
    ...["Criteria", "CoSpace (Us)", "Competitor A", "Competitor B"].map((h, i) =>
      rect(i * 244, 126, 228, 44, h, { fill: i === 1 ? PLUM : SLATE, textColor: WHITE, size: 15, bold: true })
    ),
    ...["Target audience", "Core value", "Key strengths", "Main weakness", "Pricing model"].flatMap((row, r) => [
      rect(0, 182 + r * 68, 228, 56, row, { fill: SLATE_SOFT, bold: true, align: "left", size: 13 }),
      rect(244, 182 + r * 68, 228, 56, "Our approach", { fill: LAVENDER_SOFT, align: "left", size: 13, textColor: MUTED }),
      rect(488, 182 + r * 68, 228, 56, "Notes...", { fill: WHITE, stroke: "#E8E0EF", width: 1, align: "left", size: 13, textColor: MUTED }),
      rect(732, 182 + r * 68, 228, 56, "Notes...", { fill: WHITE, stroke: "#E8E0EF", width: 1, align: "left", size: 13, textColor: MUTED }),
    ]),
  ]),

  mk("Business & Strategy", "Porter's Five Forces", "Assess competitive intensity and market attractiveness.", [
    ...header(960, "Porter's Five Forces", "Analyse industry pressure from rivals, entrants, substitutes, buyers and suppliers.", SLATE),
    ...sectionCard(320, 126, 320, 130, "Threat of New Entrants", "Barriers to entry, capital needs &\nbrand switching costs.", INDIGO, INDIGO_SOFT),
    ...sectionCard(0, 290, 286, 150, "Supplier Power", "Dependency on key vendors,\nplatforms or unique talent.", AMBER, AMBER_SOFT),
    ...sectionCard(320, 290, 320, 150, "Competitive Rivalry", "Number of rivals, differentiation &\nprice competition.", PLUM, LAVENDER_SOFT),
    ...sectionCard(674, 290, 286, 150, "Buyer Power", "Customer alternatives, sensitivity &\nleverage.", TEAL, TEAL_SOFT),
    ...sectionCard(320, 474, 320, 130, "Threat of Substitutes", "Alternative ways users solve\nthe same core job.", ROSE, ROSE_SOFT),
    line([[480, 258], [480, 288]], { endArrow: true }),
    line([[480, 472], [480, 442]], { endArrow: true }),
    line([[288, 365], [318, 365]], { endArrow: true }),
    line([[672, 365], [642, 365]], { endArrow: true }),
  ]),

  mk("Business & Strategy", "OKR Planning", "Connect one ambitious Objective to measurable Key Results.", [
    ...header(940, "OKR Planning Board", "Define 1 quarterly Objective and track 3 measurable Key Results.", PLUM),
    rect(0, 126, 940, 86, "Objective: Make CoSpace the clearest way for student teams to plan visually", { fill: LAVENDER_SOFT, stroke: PLUM, width: 1.5, size: 19, bold: true, align: "left" }),
    ...[1, 2, 3].flatMap((n, i) => [
      rect(0, 232 + i * 108, 600, 92, `Key Result ${n}\nTarget metric & baseline → goal`, { fill: WHITE, stroke: "#E8E0EF", width: 1, align: "left", size: 14 }),
      rect(616, 232 + i * 108, 150, 92, `Progress\n${[65, 40, 80][i]}%`, { fill: [TEAL_SOFT, AMBER_SOFT, INDIGO_SOFT][i], textColor: [TEAL, AMBER, INDIGO][i], size: 16, bold: true }),
      rect(782, 232 + i * 108, 158, 92, "Owner\n@name", { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1, textColor: MUTED, size: 13 }),
    ]),
  ]),

  mk("Business & Strategy", "Risk Assessment Matrix", "Map project risks by likelihood and impact with mitigation plans.", [
    ...header(920, "Risk Assessment Matrix", "Plot each risk by probability and severity, then log mitigation owners.", ROSE),
    rect(0, 126, 440, 190, "High Impact · Low Likelihood\nMonitor closely & keep contingency", { fill: AMBER_SOFT, stroke: AMBER, width: 1, size: 14, bold: true }),
    rect(456, 126, 464, 190, "High Impact · High Likelihood\nMitigate immediately (Critical)", { fill: ROSE_SOFT, stroke: ROSE, width: 1, size: 14, bold: true }),
    rect(0, 332, 440, 190, "Low Impact · Low Likelihood\nAccept & revisit monthly", { fill: TEAL_SOFT, stroke: TEAL, width: 1, size: 14, bold: true }),
    rect(456, 332, 464, 190, "Low Impact · High Likelihood\nTrack in weekly check-in", { fill: INDIGO_SOFT, stroke: INDIGO, width: 1, size: 14, bold: true }),
    rect(0, 540, 920, 44, "Risk Log  |  Risk description  ·  Owner  ·  Mitigation plan  ·  Status", { fill: SLATE, textColor: WHITE, size: 14, bold: true, align: "left" }),
    rect(0, 592, 920, 52, "1. Example: Scope creep before demo week  ·  @Owner  ·  Freeze features 5 days prior  ·  Active", { fill: WHITE, stroke: "#E8E0EF", width: 1, textColor: MUTED, size: 13, align: "left" }),
  ]),

  // ── C. PROJECT MANAGEMENT ────────────────────────────────────────────────────
  mk("Project Management", "Sprint Planning", "Align on sprint goal, backlog stories, capacity and owners.", [
    ...header(960, "Sprint Planning", "Set one clear sprint goal, pull prioritised stories and confirm team capacity.", INDIGO),
    rect(0, 124, 960, 56, "Sprint Goal: Ship chart builder & refreshed template gallery", { fill: INDIGO_SOFT, stroke: INDIGO, width: 1, size: 16, bold: true, align: "left" }),
    ...stickyColumn(0, 198, 228, 370, "Backlog", SLATE, SLATE_SOFT, ["Story 1 (3 pts)", "Story 2 (5 pts)", "Bug fix (2 pts)"]),
    ...stickyColumn(244, 198, 228, 370, "Committed", INDIGO, INDIGO_SOFT, ["Feature A (5 pts)", "Feature B (3 pts)"]),
    ...stickyColumn(488, 198, 228, 370, "In Progress", PLUM, LAVENDER_SOFT, ["Design review", "API integration"]),
    ...stickyColumn(732, 198, 228, 370, "Done / Demo", TEAL, TEAL_SOFT, ["Setup & checks"]),
  ], true),

  mk("Project Management", "Gantt Chart", "Visualise tasks, durations and dependencies across weeks.", [
    ...header(960, "Project Gantt Chart", "Stretch or move each coloured bar to match your project timeline.", PLUM),
    ...["Task / Deliverable", "Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5", "Wk 6"].map((lbl, i) =>
      rect(i === 0 ? 0 : 250 + (i - 1) * 118, 126, i === 0 ? 240 : 112, 38, lbl, { fill: SLATE, textColor: WHITE, size: 13, bold: true })
    ),
    ...([
      ["1. Discovery & research", 250, 190, INDIGO],
      ["2. Wireframes & UX", 368, 210, PLUM],
      ["3. Backend & schema", 420, 230, TEAL],
      ["4. Frontend build", 520, 260, AMBER],
      ["5. QA & testing", 720, 160, ROSE],
      ["6. Launch & review", 846, 114, PLUM],
    ] as const).flatMap(([task, bx, bw, fill], r) => [
      rect(0, 174 + r * 54, 240, 44, task, { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1, align: "left", size: 13, bold: true }),
      rect(250, 174 + r * 54, 710, 44, "", { fill: r % 2 === 0 ? WHITE : "#FAF7FD", stroke: "#E8E0EF", width: 1 }),
      rect(bx, 182 + r * 54, bw, 28, "", { fill, shape: "pill" }),
    ]),
  ], true),

  mk("Project Management", "RACI Matrix", "Clarify Responsible, Accountable, Consulted and Informed roles.", [
    ...header(940, "RACI Matrix", "Assign exactly one Accountable (A) per deliverable to avoid ambiguity.", SLATE),
    ...["Deliverable", "PM", "Design", "Engineering", "QA"].map((h, i) =>
      rect(i === 0 ? 0 : 284 + (i - 1) * 164, 126, i === 0 ? 270 : 154, 42, h, { fill: SLATE, textColor: WHITE, size: 14, bold: true })
    ),
    ...[
      ["Project charter", "A / R", "C", "C", "I"],
      ["UI prototypes", "A", "R", "C", "I"],
      ["Core implementation", "I", "C", "A / R", "C"],
      ["Security & testing", "A", "I", "C", "R"],
      ["Release launch", "A / R", "I", "R", "C"],
    ].flatMap((row, r) =>
      row.map((cell, c) =>
        rect(
          c === 0 ? 0 : 284 + (c - 1) * 164,
          178 + r * 54,
          c === 0 ? 270 : 154,
          44,
          cell,
          {
            fill: c === 0 ? "#FAF7FD" : cell.includes("A") ? LAVENDER_SOFT : cell === "R" ? TEAL_SOFT : cell === "C" ? AMBER_SOFT : WHITE,
            stroke: "#E8E0EF",
            width: 1,
            bold: c === 0 || cell.includes("A"),
            align: c === 0 ? "left" : "center",
            size: 13,
          }
        )
      )
    ),
    rect(0, 466, 940, 38, "Legend:   R = Responsible   ·   A = Accountable   ·   C = Consulted   ·   I = Informed", { fill: LAVENDER_SOFT, size: 13, bold: true }),
  ]),

  mk("Project Management", "Work Breakdown Structure", "Break a complex project into phases and deliverable tasks.", [
    ...header(940, "Work Breakdown Structure", "Decompose your main objective into manageable work packages.", PLUM),
    rect(310, 126, 320, 62, "Main Project Goal", { fill: PLUM, textColor: WHITE, size: 17, bold: true }),
    ...[0, 1, 2].flatMap((i) => {
      const px = i * 320;
      const fills = [INDIGO, TEAL, AMBER];
      const tints = [INDIGO_SOFT, TEAL_SOFT, AMBER_SOFT];
      return [
        line([[470, 188], [px + 150, 232]], { endArrow: true }),
        rect(px, 234, 300, 48, `Phase ${i + 1}: Deliverable`, { fill: fills[i], textColor: WHITE, size: 14, bold: true }),
        line([[px + 150, 282], [px + 150, 312]], { endArrow: false }),
        rect(px, 312, 300, 56, `Task ${i + 1}.1 · Sub-deliverable`, { fill: tints[i], stroke: fills[i], width: 1, size: 13 }),
        rect(px, 382, 300, 56, `Task ${i + 1}.2 · Sub-deliverable`, { fill: WHITE, stroke: "#E8E0EF", width: 1, size: 13 }),
        rect(px, 452, 300, 56, `Task ${i + 1}.3 · Sub-deliverable`, { fill: WHITE, stroke: "#E8E0EF", width: 1, size: 13 }),
      ];
    }),
  ]),

  mk("Project Management", "Project Kickoff", "Align stakeholders on goals, scope, risks, roles and milestones.", [
    ...header(960, "Project Kickoff Board", "One-page alignment sheet to launch any student or team project cleanly.", PLUM),
    ...sectionCard(0, 126, 470, 150, "Why & Success Criteria", "Problem we solve and how we measure success.", PLUM, LAVENDER_SOFT),
    ...sectionCard(490, 126, 470, 150, "Scope (In vs Out)", "In scope:\nOut of scope:", INDIGO, INDIGO_SOFT),
    ...sectionCard(0, 294, 308, 170, "Team & Roles", "Lead:\nDesign:\nEngineering:\nQA:", TEAL, TEAL_SOFT),
    ...sectionCard(326, 294, 308, 170, "Key Milestones", "M1 Kickoff:\nM2 Prototype:\nM3 Launch:", AMBER, AMBER_SOFT),
    ...sectionCard(652, 294, 308, 170, "Top Risks", "Risk 1 + owner\nRisk 2 + owner", ROSE, ROSE_SOFT),
  ]),

  mk("Project Management", "Action Item Tracker", "Track decisions, owners, priorities and due dates cleanly.", [
    ...header(940, "Action Item Tracker", "Keep follow-ups visible after every team discussion.", TEAL),
    ...["Action Item", "Owner", "Priority", "Due Date", "Status"].map((h, i) =>
      rect([0, 390, 550, 680, 810][i], 126, [378, 148, 118, 118, 130][i], 40, h, { fill: SLATE, textColor: WHITE, size: 13, bold: true })
    ),
    ...[0, 1, 2, 3, 4].flatMap((r) => [
      rect(0, 176 + r * 52, 378, 42, `Action item ${r + 1}`, { fill: WHITE, stroke: "#E8E0EF", width: 1, align: "left", size: 13 }),
      rect(390, 176 + r * 52, 148, 42, "@Name", { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1, size: 13 }),
      rect(550, 176 + r * 52, 118, 42, ["High", "Medium", "Low", "Medium", "High"][r], { fill: [ROSE_SOFT, AMBER_SOFT, TEAL_SOFT, AMBER_SOFT, ROSE_SOFT][r], size: 12, bold: true }),
      rect(680, 176 + r * 52, 118, 42, "DD MMM", { fill: WHITE, stroke: "#E8E0EF", width: 1, size: 12 }),
      rect(810, 176 + r * 52, 130, 42, ["Open", "In progress", "Done", "Open", "In progress"][r], { fill: LAVENDER_SOFT, size: 12, bold: true }),
    ]),
  ]),

  // ── D. SOFTWARE & TECHNICAL DIAGRAMS ─────────────────────────────────────────
  mk("Software & Technical", "UML Sequence Diagram", "Show ordered request/response interactions across services.", [
    ...header(940, "UML Sequence Diagram", "Trace messages top-to-bottom across actors, services and databases.", INDIGO),
    ...(["User", "Web Client", "API Server", "Database"] as const).flatMap((actor, i) => {
      const cx = i * 250 + 80;
      return [
        rect(cx - 72, 126, 144, 44, actor, { fill: [PLUM, INDIGO, TEAL, SLATE][i], textColor: WHITE, size: 14, bold: true }),
        line([[cx, 170], [cx, 540]], { color: "#A79BB4", dashed: true, width: 1.5 }),
      ];
    }),
    line([[80, 224], [330, 224]], { color: INK, endArrow: true }),
    txt(148, 214, "1. Click Login", { size: 12, bold: true }),
    line([[330, 284], [580, 284]], { color: INK, endArrow: true }),
    txt(390, 274, "2. POST /api/auth", { size: 12, bold: true }),
    line([[580, 344], [830, 344]], { color: INK, endArrow: true }),
    txt(640, 334, "3. SELECT user", { size: 12, bold: true }),
    line([[830, 404], [580, 404]], { color: TEAL, endArrow: true, dashed: true }),
    txt(648, 394, "4. User record", { size: 12, color: TEAL }),
    line([[580, 456], [330, 456]], { color: TEAL, endArrow: true, dashed: true }),
    txt(392, 446, "5. 200 OK + Cookie", { size: 12, color: TEAL }),
    line([[330, 504], [80, 504]], { color: TEAL, endArrow: true, dashed: true }),
    txt(140, 494, "6. Show Dashboard", { size: 12, color: TEAL }),
  ], true),

  mk("Software & Technical", "UML Class Diagram", "Model classes, attributes, methods and relationships.", [
    ...header(920, "UML Class Diagram", "Define properties, methods and associations between core classes.", SLATE),
    ...([
      [0, 140, "User", "id: string\nname: string\nemail: string", "+ createRoom()\n+ joinRoom()", PLUM],
      [330, 140, "Workspace", "id: string\nname: string\nvisibility: enum", "+ archive()\n+ addMember()", INDIGO],
      [660, 140, "Board", "workspaceId: string\nelements: JSON\nversion: number", "+ save()\n+ restore()", TEAL],
    ] as const).flatMap(([x, y, name, attrs, methods, color]) => [
      rect(x, y, 250, 40, name, { fill: color, textColor: WHITE, size: 15, bold: true, shape: "rectangle" }),
      rect(x, y + 40, 250, 86, attrs, { fill: WHITE, stroke: color, width: 1.5, align: "left", size: 13, shape: "rectangle" }),
      rect(x, y + 126, 250, 74, methods, { fill: "#FAF7FD", stroke: color, width: 1.5, align: "left", size: 13, shape: "rectangle" }),
    ]),
    line([[250, 236], [330, 236]], { endArrow: true, color: INK }),
    txt(262, 224, "1 .. *", { size: 11, bold: true }),
    line([[580, 236], [660, 236]], { endArrow: true, color: INK }),
    txt(596, 224, "1 .. 1", { size: 11, bold: true }),
  ]),

  mk("Software & Technical", "Entity Relationship Diagram", "Design database tables, primary keys and foreign-key links.", [
    ...header(940, "Entity Relationship Diagram (ERD)", "Map relational tables, key types and cardinality before writing migrations.", TEAL),
    ...([
      [0, 146, "user", "PK  id\n     name\n     email (unique)", PLUM],
      [330, 146, "workspace", "PK  id\n     name\nFK  owner_id\n     archived_at", INDIGO],
      [660, 146, "board", "PK/FK workspace_id\n        elements (jsonb)\n        version (int)", TEAL],
      [330, 390, "workspace_member", "PK/FK workspace_id\nPK/FK user_id\n        role (owner|member)", SLATE],
    ] as const).flatMap(([x, y, name, fields, color]) => [
      rect(x, y, 250, 38, name, { fill: color, textColor: WHITE, size: 15, bold: true, shape: "rectangle" }),
      rect(x, y + 38, 250, 114, fields, { fill: WHITE, stroke: color, width: 1.5, align: "left", size: 12, shape: "rectangle" }),
    ]),
    line([[250, 210], [330, 210]], { color: INK, endArrow: true }),
    txt(266, 198, "1 : N", { size: 11, bold: true }),
    line([[580, 210], [660, 210]], { color: INK, endArrow: true }),
    txt(596, 198, "1 : 1", { size: 11, bold: true }),
    line([[455, 298], [455, 390]], { color: INK, endArrow: true }),
    txt(465, 350, "1 : N", { size: 11, bold: true }),
    line([[125, 298], [125, 466], [330, 466]], { color: INK, endArrow: true }),
    txt(160, 454, "1 : N", { size: 11, bold: true }),
  ], true),

  mk("Software & Technical", "API Flow Diagram", "Document request validation, auth checks, DB calls and responses.", [
    ...header(960, "API Request Flow", "Standard secure backend lifecycle from client call to response.", INDIGO),
    ...([
      [0, 170, 140, 68, "Client\nRequest", INDIGO_SOFT, INDIGO],
      [184, 170, 150, 68, "Origin & Rate\nLimit Check", AMBER_SOFT, AMBER],
      [378, 170, 148, 68, "Auth Session\nVerification", PLUM, WHITE],
      [570, 170, 156, 68, "Zod Schema\nValidation", TEAL_SOFT, TEAL],
      [770, 170, 170, 68, "Database Query\n(Transaction)", SLATE_SOFT, SLATE],
    ] as const).flatMap(([x, y, w, h, label, fill, accent], i) => [
      rect(x, y, w, h, label, { fill, stroke: i === 2 ? undefined : accent, width: i === 2 ? 0 : 1.5, textColor: i === 2 ? WHITE : INK, size: 13, bold: true }),
      ...(i < 4 ? [line([[x + w + 2, y + 34], [x + w + 42, y + 34]], { endArrow: true })] : []),
    ]),
    rect(184, 310, 150, 58, "429 / 403\nBlocked", { fill: ROSE_SOFT, stroke: ROSE, width: 1, textColor: ROSE, size: 12, bold: true }),
    rect(378, 310, 148, 58, "401\nUnauthorized", { fill: ROSE_SOFT, stroke: ROSE, width: 1, textColor: ROSE, size: 12, bold: true }),
    rect(570, 310, 156, 58, "400\nInvalid Input", { fill: ROSE_SOFT, stroke: ROSE, width: 1, textColor: ROSE, size: 12, bold: true }),
    rect(770, 310, 170, 58, "200 / 201 / 204\nJSON Response", { fill: TEAL_SOFT, stroke: TEAL, width: 1.5, textColor: TEAL, size: 12, bold: true }),
    line([[259, 238], [259, 308]], { color: ROSE, dashed: true, endArrow: true }),
    line([[452, 238], [452, 308]], { color: ROSE, dashed: true, endArrow: true }),
    line([[648, 238], [648, 308]], { color: ROSE, dashed: true, endArrow: true }),
    line([[855, 238], [855, 308]], { color: TEAL, endArrow: true }),
  ]),

  mk("Software & Technical", "CI/CD Pipeline", "Plan automated build, test, security and deployment stages.", [
    ...header(960, "CI/CD Pipeline", "Visualise every automated gate from code push to production.", SLATE),
    ...([
      ["1. Commit &\nPull Request", "Lint · Format\nPeer review", SLATE, SLATE_SOFT],
      ["2. Build &\nType Check", "tsc --noEmit\nNext.js build", INDIGO, INDIGO_SOFT],
      ["3. Automated\nTests", "Unit & DB\nintegration", TEAL, TEAL_SOFT],
      ["4. Staging\nDeploy", "Preview env &\nsmoke checks", AMBER, AMBER_SOFT],
      ["5. Production\nRelease", "Zero-downtime\nmonitoring", PLUM, LAVENDER_SOFT],
    ] as const).flatMap(([title, body, accent, tint], i) => [
      ...sectionCard(i * 194, 150, 178, 210, title, body, accent, tint),
      ...(i < 4 ? [line([[i * 194 + 178, 255], [i * 194 + 194, 255]], { endArrow: true })] : []),
    ]),
    rect(0, 396, 960, 48, "Rollback Policy: Auto-revert if health checks or error thresholds breach post-deploy.", { fill: ROSE_SOFT, stroke: ROSE, width: 1, textColor: ROSE, size: 13, bold: true }),
  ]),

  mk("Software & Technical", "Microservices Architecture", "Map independent domain services, gateway, bus and datastores.", [
    ...header(960, "Microservices Architecture", "Organise services around business capabilities and async events.", INDIGO),
    rect(340, 126, 280, 56, "API Gateway / Auth Edge", { fill: PLUM, textColor: WHITE, size: 15, bold: true }),
    ...([
      [0, "Users Service", "Profile & auth", INDIGO],
      [250, "Workspace Service", "Rooms & access", TEAL],
      [500, "Board Service", "Sync & versions", AMBER],
      [750, "Chat Service", "Messages & files", ROSE],
    ] as const).flatMap(([x, title, sub, color]) => [
      line([[480, 182], [x + 100, 232]], { endArrow: true }),
      rect(x, 234, 200, 76, `${title}\n${sub}`, { fill: WHITE, stroke: color, width: 2, size: 13, bold: true }),
      line([[x + 100, 310], [x + 100, 356]], { endArrow: true }),
      rect(x + 25, 358, 150, 48, "Private DB", { shape: "pill", fill: SLATE_SOFT, stroke: SLATE, width: 1, size: 12, bold: true }),
    ]),
    rect(0, 446, 950, 50, "Asynchronous Event Bus (Message Queue / Pub-Sub)", { fill: LAVENDER_SOFT, stroke: PLUM, width: 1.5, textColor: PLUM, size: 14, bold: true }),
  ]),

  mk("Software & Technical", "User Authentication Flow", "Trace sign-in, OAuth, session creation and protected routes.", [
    ...header(940, "User Authentication Flow", "Compare email/password and OAuth login paths to session cookies.", PLUM),
    rect(0, 200, 150, 62, "Login Page", { fill: LAVENDER_SOFT, stroke: PLUM, width: 1.5, size: 14, bold: true }),
    rect(210, 136, 170, 58, "Email & Password\nCredentials", { fill: WHITE, stroke: INDIGO, width: 1.5, size: 13 }),
    rect(210, 268, 170, 58, "Google OAuth\nProvider", { fill: WHITE, stroke: TEAL, width: 1.5, size: 13 }),
    rect(440, 200, 160, 62, "Verify Identity\n(Better Auth)", { fill: PLUM, textColor: WHITE, size: 13, bold: true }),
    rect(660, 200, 140, 62, "Create DB\nSession", { fill: SLATE_SOFT, stroke: SLATE, width: 1.5, size: 13, bold: true }),
    rect(828, 136, 112, 58, "Invite\n(/invite/...)", { fill: AMBER_SOFT, stroke: AMBER, width: 1, size: 12, bold: true }),
    rect(828, 268, 112, 58, "Dashboard\n(/workspaces)", { fill: TEAL_SOFT, stroke: TEAL, width: 1.5, size: 12, bold: true }),
    line([[150, 220], [208, 165]], { endArrow: true }),
    line([[150, 242], [208, 297]], { endArrow: true }),
    line([[380, 165], [438, 220]], { endArrow: true }),
    line([[380, 297], [438, 242]], { endArrow: true }),
    line([[600, 231], [658, 231]], { endArrow: true }),
    line([[800, 218], [826, 165]], { endArrow: true }),
    line([[800, 242], [826, 297]], { endArrow: true }),
  ]),

  // ── E. PRODUCT DESIGN & UX ───────────────────────────────────────────────────
  mk("Product Design & UX", "User Persona", "Capture goals, behaviours, needs and frustrations of a target user.", [
    ...header(940, "User Persona", "Build shared team empathy around one realistic user archetype.", PLUM),
    rect(0, 126, 280, 420, "", { fill: LAVENDER_SOFT, stroke: PLUM, width: 1 }),
    rect(76, 152, 128, 128, "Avatar", { shape: "ellipse", fill: PLUM, textColor: WHITE, size: 16, bold: true }),
    txt(56, 316, "Persona Name", { size: 19, bold: true }),
    txt(46, 344, "Role · Age · Location", { size: 13, color: MUTED }),
    rect(22, 372, 236, 148, "\"A short quote summing up what they care about most.\"", { fill: WHITE, italic: true, size: 13, textColor: INK }),
    ...sectionCard(300, 126, 310, 200, "Goals & Motivations", "• What are they trying to achieve?\n• What does success feel like?", TEAL, TEAL_SOFT),
    ...sectionCard(630, 126, 310, 200, "Pain Points", "• What slows them down today?\n• Biggest current frustration?", ROSE, ROSE_SOFT),
    ...sectionCard(300, 346, 310, 200, "Behaviours & Tools", "• Daily workflow & habits\n• Devices & apps used", INDIGO, INDIGO_SOFT),
    ...sectionCard(630, 346, 310, 200, "Opportunities for CoSpace", "• How our product removes friction\n• Key feature ideas", AMBER, AMBER_SOFT),
  ], true),

  mk("Product Design & UX", "Customer Journey Map", "Follow user actions, touchpoints, feelings and opportunities across stages.", [
    ...header(960, "Customer Journey Map", "Visualise the end-to-end experience from first discovery to advocacy.", INDIGO),
    ...["Stage", "1. Discover", "2. Sign Up", "3. First Room", "4. Collaborate", "5. Return"].map((h, i) =>
      rect(i === 0 ? 0 : 148 + (i - 1) * 164, 126, i === 0 ? 136 : 154, 42, h, { fill: i === 0 ? SLATE : [INDIGO, PLUM, TEAL, AMBER, ROSE][i - 1], textColor: WHITE, size: 13, bold: true })
    ),
    ...["User Actions", "Touchpoints", "Emotions", "Opportunities"].flatMap((row, r) => [
      rect(0, 180 + r * 86, 136, 74, row, { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1, bold: true, size: 13 }),
      ...[0, 1, 2, 3, 4].map((c) =>
        rect(148 + c * 164, 180 + r * 86, 154, 74, r === 2 ? ["Curious", "Focused", "Excited", "Happy", "Confident"][c] : "Add detail...", { fill: WHITE, stroke: "#E8E0EF", width: 1, textColor: r === 2 ? PLUM : MUTED, bold: r === 2, size: 12 })
      ),
    ]),
  ]),

  mk("Product Design & UX", "User Story Mapping", "Organise user activities horizontally and releases vertically.", [
    ...header(960, "User Story Mapping", "Lay out the core user journey left-to-right, then slice into MVP and v2.", TEAL),
    ...["Activity 1: Onboard", "Activity 2: Plan", "Activity 3: Collaborate", "Activity 4: Share"].map((act, i) =>
      rect(i * 244, 126, 228, 46, act, { fill: PLUM, textColor: WHITE, size: 14, bold: true })
    ),
    txt(0, 200, "Release 1 · MVP", { size: 13, bold: true, color: TEAL }),
    ...[0, 1, 2, 3].map((i) =>
      rect(i * 244, 212, 228, 86, "Must-have user story", { shape: "sticky", fill: TEAL_SOFT, size: 13 })
    ),
    txt(0, 326, "Release 2 · Next", { size: 13, bold: true, color: AMBER }),
    ...[0, 1, 2, 3].map((i) =>
      rect(i * 244, 338, 228, 86, "Nice-to-have story", { shape: "sticky", fill: AMBER_SOFT, size: 13 })
    ),
  ]),

  mk("Product Design & UX", "Design Thinking Process", "Walk through Empathize, Define, Ideate, Prototype and Test.", [
    ...header(960, "Design Thinking Process", "Capture learnings as your team moves iteratively through all five stages.", PLUM),
    ...([
      ["1. Empathize", "Interviews, observation\n& real stories.", ROSE, ROSE_SOFT],
      ["2. Define", "Problem statement\n& HMW framing.", PLUM, LAVENDER_SOFT],
      ["3. Ideate", "Divergent sketching\n& bold concepts.", AMBER, AMBER_SOFT],
      ["4. Prototype", "Fast mockups &\nclickable flows.", INDIGO, INDIGO_SOFT],
      ["5. Test", "Feedback, metrics\n& iteration.", TEAL, TEAL_SOFT],
    ] as const).flatMap(([t, b, accent, tint], i) => [
      ...sectionCard(i * 194, 140, 178, 250, t, b, accent, tint),
      ...(i < 4 ? [line([[i * 194 + 178, 265], [i * 194 + 194, 265]], { endArrow: true })] : []),
    ]),
    line([[860, 400], [860, 434], [90, 434], [90, 394]], { dashed: true, color: PLUM, endArrow: true }),
    txt(370, 456, "Iterate based on real user feedback", { size: 13, color: PLUM, bold: true }),
  ]),

  mk("Product Design & UX", "Wireframe Planning", "Sketch three side-by-side low-fidelity app screens quickly.", [
    ...header(940, "Wireframe Planning", "Outline screen layout, hierarchy and key actions before visual polish.", SLATE),
    ...["Screen 1 · Entry", "Screen 2 · Core View", "Screen 3 · Action"].map((label, i) => {
      const x = i * 320;
      return [
        rect(x, 126, 292, 430, "", { fill: WHITE, stroke: SLATE, width: 2 }),
        rect(x, 126, 292, 38, label, { fill: SLATE, textColor: WHITE, size: 13, bold: true, shape: "rectangle" }),
        rect(x + 18, 182, 256, 36, "Header / Search bar", { fill: SLATE_SOFT, size: 12 }),
        rect(x + 18, 232, 256, 120, "Hero / Primary content block", { fill: "#FAF7FD", stroke: "#D7C9E4", width: 1, size: 12, textColor: MUTED }),
        rect(x + 18, 368, 122, 86, "Card A", { fill: LAVENDER_SOFT, size: 12 }),
        rect(x + 152, 368, 122, 86, "Card B", { fill: INDIGO_SOFT, size: 12 }),
        rect(x + 18, 476, 256, 44, "Primary Action Button", { fill: PLUM, textColor: WHITE, size: 13, bold: true }),
      ];
    }).flat(),
  ]),

  // ── F. MEETINGS & TEAMWORK ───────────────────────────────────────────────────
  mk("Meetings & Teamwork", "Start Stop Continue", "Quick structured retrospective for any team or project sprint.", [
    ...header(940, "Start · Stop · Continue", "Gather honest feedback fast and turn insights into next-sprint habits.", PLUM),
    ...stickyColumn(0, 126, 300, 410, "Start doing", TEAL, TEAL_SOFT, ["New practice\nto adopt", "Helpful ritual"]),
    ...stickyColumn(320, 126, 300, 410, "Stop doing", ROSE, ROSE_SOFT, ["Habit slowing\nus down", "Unneeded friction"]),
    ...stickyColumn(640, 126, 300, 410, "Continue doing", PLUM, LAVENDER_SOFT, ["What worked\nreally well", "Keep doing this"]),
  ]),

  mk("Meetings & Teamwork", "Team Charter", "Establish shared norms, communication channels and working agreements.", [
    ...header(960, "Team Charter", "Agree upfront on how your team works, decides and resolves conflict.", INDIGO),
    ...sectionCard(0, 126, 470, 170, "Mission & Shared Values", "Why this team exists and principles we uphold.", PLUM, LAVENDER_SOFT),
    ...sectionCard(490, 126, 470, 170, "Roles & Ownership", "Who leads design, build, docs and coordination.", INDIGO, INDIGO_SOFT),
    ...sectionCard(0, 314, 308, 180, "Communication Norms", "Chat vs meetings, response times\n& async updates.", TEAL, TEAL_SOFT),
    ...sectionCard(326, 314, 308, 180, "Decision Making", "How we resolve disagreements &\napprove major changes.", AMBER, AMBER_SOFT),
    ...sectionCard(652, 314, 308, 180, "Cadence & Check-ins", "Weekly sync day, stand-ups &\nretrospective rhythm.", SLATE, SLATE_SOFT),
  ]),

  mk("Meetings & Teamwork", "Decision Log", "Record important team decisions, rationale, owners and dates.", [
    ...header(940, "Decision Log", "Preserve why decisions were made so future teammates have full context.", SLATE),
    ...["Date", "Decision", "Rationale / Context", "Owner"].map((h, i) =>
      rect([0, 130, 420, 770][i], 126, [118, 278, 338, 170][i], 40, h, { fill: SLATE, textColor: WHITE, size: 13, bold: true })
    ),
    ...[0, 1, 2, 3].flatMap((r) => [
      rect(0, 176 + r * 68, 118, 56, "DD MMM", { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1, size: 12 }),
      rect(130, 176 + r * 68, 278, 56, `Decision ${r + 1}`, { fill: LAVENDER_SOFT, align: "left", size: 13, bold: true }),
      rect(420, 176 + r * 68, 338, 56, "Options considered & why we chose this", { fill: WHITE, stroke: "#E8E0EF", width: 1, align: "left", size: 12, textColor: MUTED }),
      rect(770, 176 + r * 68, 170, 56, "@Owner", { fill: WHITE, stroke: "#E8E0EF", width: 1, size: 12 }),
    ]),
  ]),

  mk("Meetings & Teamwork", "Meeting Agenda", "Keep meetings focused with timed topics, goals and notes.", [
    ...header(900, "Meeting Agenda", "Share before the call so everyone comes prepared.", PLUM),
    ...sectionCard(0, 126, 440, 126, "Meeting Goal", "What decision or outcome makes this meeting a success?", PLUM, LAVENDER_SOFT),
    ...sectionCard(460, 126, 440, 126, "Attendees & Roles", "Facilitator · Note-taker · Attendees", INDIGO, INDIGO_SOFT),
    ...["Time", "Topic", "Notes & Next Step"].map((h, i) =>
      rect([0, 140, 480][i], 270, [126, 326, 420][i], 38, h, { fill: SLATE, textColor: WHITE, size: 13, bold: true })
    ),
    ...[0, 1, 2].flatMap((r) => [
      rect(0, 318 + r * 64, 126, 54, `${[5, 20, 10][r]} min`, { fill: AMBER_SOFT, size: 13, bold: true }),
      rect(140, 318 + r * 64, 326, 54, ["Check-in & context", "Core discussion", "Action items & wrap"][r], { fill: WHITE, stroke: "#E8E0EF", width: 1, align: "left", size: 13 }),
      rect(480, 318 + r * 64, 420, 54, "Write takeaways...", { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1, align: "left", size: 12, textColor: MUTED }),
    ]),
  ]),

  // ── G. EDUCATION & RESEARCH ──────────────────────────────────────────────────
  mk("Education & Research", "Research Planning", "Structure your research question, methodology, sources and milestones.", [
    ...header(960, "Research Planning Board", "Organise academic or user research clearly from hypothesis to findings.", INDIGO),
    ...sectionCard(0, 126, 470, 150, "Research Question", "What exact question are we trying to answer?", PLUM, LAVENDER_SOFT),
    ...sectionCard(490, 126, 470, 150, "Hypothesis", "Expected outcome and reasoning behind it.", INDIGO, INDIGO_SOFT),
    ...sectionCard(0, 294, 308, 190, "Methodology", "Qualitative / Quantitative\nSurveys, interviews, tests", TEAL, TEAL_SOFT),
    ...sectionCard(326, 294, 308, 190, "Key Sources", "Papers, datasets,\nreferences & links", SLATE, SLATE_SOFT),
    ...sectionCard(652, 294, 308, 190, "Timeline & Milestones", "Lit review → Data →\nAnalysis → Report", AMBER, AMBER_SOFT),
  ]),

  mk("Education & Research", "Hypothesis Mapping", "Connect assumptions to testable experiments and evidence.", [
    ...header(920, "Hypothesis Mapping", "Turn assumptions into measurable experiments with clear pass/fail criteria.", TEAL),
    ...["Assumption", "Hypothesis", "Experiment", "Result / Evidence"].map((h, i) =>
      rect(i * 234, 126, 218, 42, h, { fill: [SLATE, PLUM, INDIGO, TEAL][i], textColor: WHITE, size: 13, bold: true })
    ),
    ...[0, 1, 2].flatMap((r) => [
      rect(0, 182 + r * 102, 218, 86, `We believe that... (${r + 1})`, { fill: SLATE_SOFT, align: "left", size: 12 }),
      rect(234, 182 + r * 102, 218, 86, "If we do X, then Y\nwill happen.", { fill: LAVENDER_SOFT, align: "left", size: 12 }),
      rect(468, 182 + r * 102, 218, 86, "How we will test\nwith real data.", { fill: INDIGO_SOFT, align: "left", size: 12 }),
      rect(702, 182 + r * 102, 218, 86, "Validated /\nInvalidated", { fill: TEAL_SOFT, align: "left", size: 12 }),
    ]),
  ]),

  mk("Education & Research", "Pros and Cons Analysis", "Weigh trade-offs side-by-side before picking a path.", [
    ...header(900, "Pros & Cons Analysis", "Compare benefits, drawbacks and weighted considerations objectively.", PLUM),
    rect(0, 126, 900, 50, "Decision Topic: Write the option you are evaluating", { fill: "#FAF7FD", stroke: PLUM, width: 1.5, size: 16, bold: true, align: "left" }),
    ...stickyColumn(0, 194, 440, 350, "Pros · Arguments For", TEAL, TEAL_SOFT, ["Key benefit #1", "Long-term upside", "Cost or speed advantage"]),
    ...stickyColumn(460, 194, 440, 350, "Cons · Arguments Against", ROSE, ROSE_SOFT, ["Main risk #1", "Trade-off or cost", "Open question"]),
    rect(0, 564, 900, 56, "Final Conclusion: Proceed / Revise / Reject — and why.", { fill: LAVENDER_SOFT, stroke: PLUM, width: 1, size: 14, bold: true, align: "left" }),
  ]),

  mk("Education & Research", "Literature Review Map", "Group papers, themes, methods and research gaps visually.", [
    ...header(960, "Literature Review Map", "Synthesise papers into themes and spot the gap your project fills.", INDIGO),
    ...sectionCard(0, 126, 308, 220, "Theme A", "Paper 1 (Year) · finding\nPaper 2 (Year) · finding", INDIGO, INDIGO_SOFT),
    ...sectionCard(326, 126, 308, 220, "Theme B", "Paper 3 (Year) · finding\nPaper 4 (Year) · finding", PLUM, LAVENDER_SOFT),
    ...sectionCard(652, 126, 308, 220, "Theme C", "Paper 5 (Year) · finding\nPaper 6 (Year) · finding", SLATE, SLATE_SOFT),
    ...sectionCard(0, 366, 470, 160, "Key Agreements & Contradictions", "Where authors agree vs disagree.", TEAL, TEAL_SOFT),
    ...sectionCard(490, 366, 470, 160, "Identified Research Gap", "What remains unsolved that our work addresses.", AMBER, AMBER_SOFT),
  ]),

  // ── H. MARKETING & GROWTH ────────────────────────────────────────────────────
  mk("Marketing & Growth", "Content Calendar", "Plan weekly posts, channels, owners and publishing status.", [
    ...header(960, "Content Calendar", "Coordinate upcoming content across channels in one shared view.", PLUM),
    ...["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((day, i) =>
      rect(i * 194, 126, 182, 40, day, { fill: [PLUM, INDIGO, TEAL, AMBER, ROSE][i], textColor: WHITE, size: 13, bold: true })
    ),
    ...[0, 1, 2, 3, 4].flatMap((c) => [
      rect(c * 194, 178, 182, 120, `Week 1\nChannel · Topic`, { shape: "sticky", fill: [LAVENDER_SOFT, INDIGO_SOFT, TEAL_SOFT, AMBER_SOFT, ROSE_SOFT][c], size: 12 }),
      rect(c * 194, 314, 182, 120, `Week 2\nChannel · Topic`, { fill: WHITE, stroke: "#E8E0EF", width: 1, textColor: MUTED, size: 12 }),
    ]),
  ]),

  mk("Marketing & Growth", "Sales Funnel", "Map conversion stages from awareness through loyal advocacy.", [
    ...header(900, "Sales & Marketing Funnel", "Identify drop-offs and optimise messaging at every customer stage.", PLUM),
    ...([
      [60, 780, "1. Awareness — Reach & impressions", PLUM, WHITE],
      [120, 660, "2. Interest — Site visits & sign-ups", INDIGO, WHITE],
      [180, 540, "3. Consideration — Trials & demos", TEAL, WHITE],
      [240, 420, "4. Conversion — Active teams", AMBER, WHITE],
      [300, 300, "5. Retention & Advocacy", ROSE, WHITE],
    ] as const).map(([x, w, label, fill, tc], i) =>
      rect(x, 140 + i * 74, w, 58, label, { fill, textColor: tc, size: 15, bold: true, shape: "rounded" })
    ),
  ]),

  mk("Marketing & Growth", "Go-To-Market Strategy", "Align target audience, positioning, channels and launch plan.", [
    ...header(960, "Go-To-Market Strategy", "One-page launch blueprint for a new product, club or feature.", INDIGO),
    ...sectionCard(0, 126, 308, 190, "Target Audience", "Primary segment, early adopters &\nkey jobs to be done.", INDIGO, INDIGO_SOFT),
    ...sectionCard(326, 126, 308, 190, "Positioning & Message", "One-line pitch, promise &\nkey differentiators.", PLUM, LAVENDER_SOFT),
    ...sectionCard(652, 126, 308, 190, "Acquisition Channels", "Communities, content, referrals\n& campus partnerships.", TEAL, TEAL_SOFT),
    ...sectionCard(0, 336, 470, 160, "Launch Milestones", "Beta → Feedback → Public launch → Follow-up", AMBER, AMBER_SOFT),
    ...sectionCard(490, 336, 470, 160, "Success Metrics (KPIs)", "Sign-ups, active rooms, retention & feedback score", ROSE, ROSE_SOFT),
  ]),

  mk("Marketing & Growth", "Brand Positioning", "Clarify what makes your product unique and memorable.", [
    ...header(920, "Brand Positioning Statement", "Define your category, audience, promise and proof points.", PLUM),
    ...sectionCard(0, 126, 450, 146, "For (Target Customer)", "Describe the group who needs you most.", PLUM, LAVENDER_SOFT),
    ...sectionCard(470, 126, 450, 146, "Who (Need / Problem)", "The frustration or gap they face today.", ROSE, ROSE_SOFT),
    ...sectionCard(0, 290, 450, 146, "Our Product Is (Category)", "The clear category people immediately understand.", INDIGO, INDIGO_SOFT),
    ...sectionCard(470, 290, 450, 146, "That Delivers (Key Benefit)", "The strongest reason to choose you.", TEAL, TEAL_SOFT),
    rect(0, 456, 920, 76, "Unlike [alternatives], we [unique advantage & proof].", { fill: SLATE, textColor: WHITE, size: 17, bold: true }),
  ]),

  // ── I. PERSONAL PLANNING & PRODUCTIVITY ──────────────────────────────────────
  mk("Personal & Productivity", "Weekly Planner", "Map top goals, daily priorities and end-of-week reflection.", [
    ...header(960, "Weekly Planner", "Focus each day around 1–3 meaningful outcomes.", PLUM),
    rect(0, 126, 960, 50, "Top 3 Goals This Week:   1. ____________     2. ____________     3. ____________", { fill: LAVENDER_SOFT, stroke: PLUM, width: 1, size: 14, bold: true, align: "left" }),
    ...["Mon", "Tue", "Wed", "Thu", "Fri", "Sat / Sun"].map((day, i) => [
      rect((i % 3) * 326, 194 + Math.floor(i / 3) * 168, 308, 36, day, { fill: [PLUM, INDIGO, TEAL, SLATE, AMBER, ROSE][i], textColor: WHITE, size: 13, bold: true }),
      rect((i % 3) * 326, 234 + Math.floor(i / 3) * 168, 308, 114, "• Top priority\n• Task\n• Notes", { fill: WHITE, stroke: "#E8E0EF", width: 1, align: "left", size: 13, textColor: MUTED }),
    ]).flat(),
  ]),

  mk("Personal & Productivity", "Habit Tracker", "Track daily consistency across up to five personal habits.", [
    ...header(920, "Weekly Habit Tracker", "Mark each day complete to build steady momentum.", TEAL),
    ...["Habit", "M", "T", "W", "T", "F", "S", "S"].map((h, i) =>
      rect(i === 0 ? 0 : 284 + (i - 1) * 90, 126, i === 0 ? 270 : 78, 40, h, { fill: SLATE, textColor: WHITE, size: 13, bold: true })
    ),
    ...["Deep study (2h)", "Exercise / walk", "Read 20 pages", "Code practice", "Plan tomorrow"].flatMap((habit, r) => [
      rect(0, 178 + r * 54, 270, 44, habit, { fill: "#FAF7FD", stroke: "#E8E0EF", width: 1, align: "left", size: 13, bold: true }),
      ...[0, 1, 2, 3, 4, 5, 6].map((d) =>
        rect(284 + d * 90, 178 + r * 54, 78, 44, "", { fill: (r + d) % 3 === 0 ? TEAL_SOFT : WHITE, stroke: "#E8E0EF", width: 1 })
      ),
    ]),
  ]),

  mk("Personal & Productivity", "Travel Planning", "Organise itinerary days, bookings, budget and packing list.", [
    ...header(940, "Trip & Travel Planner", "Plan your group getaway, bookings and packing checklist in one place.", AMBER),
    ...sectionCard(0, 126, 300, 180, "Day 1 · Arrival", "Morning:\nAfternoon:\nEvening:", INDIGO, INDIGO_SOFT),
    ...sectionCard(320, 126, 300, 180, "Day 2 · Explore", "Morning:\nAfternoon:\nEvening:", TEAL, TEAL_SOFT),
    ...sectionCard(640, 126, 300, 180, "Day 3 · Return", "Morning:\nAfternoon:\nTravel home:", PLUM, LAVENDER_SOFT),
    ...sectionCard(0, 326, 460, 160, "Bookings & Stays", "Flights / train:\nHotel / stay:\nKey addresses:", SLATE, SLATE_SOFT),
    ...sectionCard(480, 326, 460, 160, "Packing & Budget", "Must-bring items:\nShared costs & split:", AMBER, AMBER_SOFT),
  ]),

  mk("Personal & Productivity", "Decision Tree", "Weigh choices, branch outcomes and pick the strongest option.", [
    ...header(920, "Decision Tree", "Map options, possible outcomes and trade-offs visually.", PLUM),
    rect(0, 290, 190, 68, "Decision to\nMake", { fill: PLUM, textColor: WHITE, size: 15, bold: true }),
    rect(280, 158, 190, 68, "Option A", { fill: INDIGO, textColor: WHITE, size: 15, bold: true }),
    rect(280, 422, 190, 68, "Option B", { fill: TEAL, textColor: WHITE, size: 15, bold: true }),
    rect(580, 118, 280, 62, "Best case A · High upside", { fill: TEAL_SOFT, stroke: TEAL, width: 1, size: 13 }),
    rect(580, 200, 280, 62, "Risk case A · Mitigation", { fill: ROSE_SOFT, stroke: ROSE, width: 1, size: 13 }),
    rect(580, 382, 280, 62, "Best case B · Steady outcome", { fill: INDIGO_SOFT, stroke: INDIGO, width: 1, size: 13 }),
    rect(580, 464, 280, 62, "Risk case B · Mitigation", { fill: AMBER_SOFT, stroke: AMBER, width: 1, size: 13 }),
    line([[190, 312], [278, 192]], { endArrow: true }),
    line([[190, 336], [278, 456]], { endArrow: true }),
    line([[470, 178], [578, 149]], { endArrow: true }),
    line([[470, 206], [578, 231]], { endArrow: true }),
    line([[470, 442], [578, 413]], { endArrow: true }),
    line([[470, 470], [578, 495]], { endArrow: true }),
  ]),
];
