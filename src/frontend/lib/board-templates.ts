import type { BoardElement } from "@/shared/validation/board";
import { PRO_TEMPLATES } from "./board-templates-pro";
import { EXPANDED_TEMPLATES } from "./board-templates-expanded";

// Every template is made of ordinary board objects, so all of it stays editable.
// These are original layouts of common team frameworks. IDs are replaced on insert.
const INK = "#202A2E";
const PAPER = ["#DDEBE5", "#F7E3DA", "#FDF0C2", "#DCE8F2"];
let count = 0;
const id = () => `t${count++}`;

type Shape = "rounded" | "ellipse" | "sticky";
const box = (x: number, y: number, w: number, h: number, text = "", fill = "#ffffff", shape: Shape = "rounded"): BoardElement => ({
  id: id(), type: "rect", shape, color: shape === "sticky" ? INK : "#3D8277", fill, width: shape === "sticky" ? 0 : 2, x, y, w, h, size: 16, text,
});
const label = (x: number, y: number, text: string, size = 20): BoardElement => ({ id: id(), type: "text", color: INK, size, bold: true, x, y, text });
const arrow = (x1: number, y1: number, x2: number, y2: number): BoardElement => ({
  id: id(), type: "path", color: INK, width: 2, endArrow: true, points: [[x1, y1], [x2, y2]],
});

// Side-by-side sections, each with a heading and two sticky notes.
const columns = (names: string[]) =>
  names.flatMap((name, i) => [
    box(i * 220, 0, 200, 430),
    label(i * 220 + 16, 36, name),
    box(i * 220 + 20, 60, 160, 160, "Add a note", PAPER[i % 4], "sticky"),
    box(i * 220 + 20, 240, 160, 160, "", PAPER[i % 4], "sticky"),
  ]);

// A grid of titled boxes, `across` to a row.
const grid = (names: string[], across: number, w = 260, h = 200) =>
  names.flatMap((name, i) => {
    const x = (i % across) * (w + 16);
    const y = Math.floor(i / across) * (h + 16);
    return [box(x, y, w, h, "", PAPER[i % 4]), label(x + 16, y + 32, name, 18), box(x + 16, y + 56, w - 32, h - 76, "Write here")];
  });

// Boxes in a row joined by arrows.
const flow = (names: string[]) =>
  names.flatMap((name, i) => [
    box(i * 220, 0, 160, 90, name, PAPER[i % 4]),
    ...(i < names.length - 1 ? [arrow(i * 220 + 164, 45, i * 220 + 216, 45)] : []),
  ]);

// A central idea with four branches.
const map = (middle: string) => [
  box(300, 190, 200, 110, middle, "#DDEBE5", "ellipse"),
  ...[[0, 0, 300, 210, 160, 80], [640, 0, 500, 210, 640, 80], [0, 410, 300, 280, 160, 410], [640, 410, 500, 280, 640, 410]].flatMap(
    ([x, y, x1, y1, x2, y2], i) => [box(x, y, 160, 80, `Idea ${i + 1}`, PAPER[i]), arrow(x1, y1, x2, y2)]
  ),
];

export type Template = { name: string; category: string; description: string; elements: BoardElement[]; featured?: boolean };
const make = (category: string, name: string, description: string, elements: BoardElement[]): Template => ({ category, name, description, elements });

const tilt = (item: BoardElement, rotation: number): BoardElement => ({ ...item, rotation });
const sticker = (x: number, y: number, text: string): BoardElement => ({ id: id(), type: "text", color: INK, size: 56, x, y, text });
const BRIGHT = ["#FFD6CC", "#FFE89A", "#BDEBD3", "#CFE0FF", "#EBD4FF", "#FFD1E8"];
const tiles = (words: string[], angle: number) =>
  words.flatMap((word, i) => {
    const x = (i % 3) * 250;
    const y = Math.floor(i / 3) * 240 + 90;
    return [tilt(box(x, y, 220, 200, "", "#ffffff"), i % 2 ? angle : -angle), tilt(box(x + 14, y + 14, 192, 130, word, BRIGHT[i]), i % 2 ? angle : -angle)];
  });

export const TEMPLATES: Template[] = [
  make("Creative", "Scrapbook moodboard", "Tilted frames and stickers for collecting ideas.", [
    label(0, 40, "My moodboard", 40), ...tiles(["Colours", "Textures", "Type", "Places", "Objects", "Feeling"], 4), sticker(690, 60, "✨"), sticker(230, 530, "🌿"),
  ]),
  make("Creative", "Vision board", "Six bright areas for your goals.", [
    label(0, 40, "My vision this year", 40), ...tiles(["Learn", "Create", "Health", "Travel", "Career", "People"], 2), sticker(470, 55, "🌟"),
  ]),
  make("Creative", "Comic strip", "Panels, speech bubbles and captions.", [
    label(0, 30, "My comic", 36),
    ...[0, 1, 2].flatMap((i) => [
      box(i * 260, 60, 240, 260, "", BRIGHT[i + 1]),
      box(i * 260 + 30, 80, 180, 80, "Say something!", "#ffffff", "ellipse"),
      sticker(i * 260 + 90, 250, ["🙂", "😮", "🎉"][i]),
      box(i * 260, 332, 240, 56, "Caption"),
    ]),
  ]),
  make("Fun", "Would you rather", "Vote with sticky notes for one side.", [
    label(0, 40, "Would you rather…", 40),
    box(0, 70, 300, 240, "Option A", BRIGHT[0]), box(340, 70, 300, 240, "Option B", BRIGHT[3]),
    box(294, 160, 52, 52, "or", "#ffffff", "ellipse"), sticker(20, 140, "🏖️"), sticker(560, 140, "🏔️"),
  ]),
  make("Brainstorming", "Mind map", "A central topic with four branches.", map("Main idea")),
  make("Brainstorming", "Crazy 8s", "Sketch eight ideas in eight minutes.", grid([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Idea ${n}`), 4, 200, 180)),
  make("Brainstorming", "SCAMPER", "Seven prompts for improving an idea.", grid(["Substitute", "Combine", "Adapt", "Modify", "Put to other use", "Eliminate", "Reverse"], 4, 220, 200)),
  make("Software", "System architecture", "Client, API, services and storage.", flow(["Web client", "API server", "Service", "Database"])),
  make("Software", "User flow", "Screens a person passes through.", flow(["Landing", "Sign up", "Create room", "Whiteboard"])),
  make("Project", "Kanban board", "Track work from to do to done.", columns(["To do", "Doing", "Done"])),
  make("Project", "Eisenhower matrix", "Sort tasks by urgency and importance.", grid(["Do first", "Schedule", "Delegate", "Drop"], 2)),
  make("Project", "Roadmap", "Four stages in order.", flow(["Research", "Design", "Build", "Launch"])),
  make("Product", "Empathy map", "What a user says, thinks, does and feels.", grid(["Says", "Thinks", "Does", "Feels"], 2)),
  make("Education", "Study plan", "Plan topics across a week.", columns(["Topics", "This week", "Revise", "Done"])),
  make("Meetings", "Retrospective", "Review a sprint together.", columns(["Went well", "To improve", "Actions"])),
  make("Meetings", "Daily stand-up", "Yesterday, today and blockers.", columns(["Yesterday", "Today", "Blockers"])),
  make("Business", "SWOT analysis", "Strengths, weaknesses, opportunities, threats.", grid(["Strengths", "Weaknesses", "Opportunities", "Threats"], 2)),
  make("Business", "Lean canvas", "Nine parts of a startup idea.", grid(["Problem", "Solution", "Value", "Advantage", "Customers", "Metrics", "Channels", "Costs", "Revenue"], 3, 240, 190)),
];

// ---- Showcase templates ----

// A borderless filled card with its own text colour.
const card = (x: number, y: number, w: number, h: number, fill: string, text = "", color = INK, size = 16, bold = false): BoardElement => ({
  id: id(), type: "rect", shape: "rounded", color: fill, fill, width: 0, x, y, w, h, text, textColor: color, size, bold,
});
const banner = (title: string, subtitle: string, fill: string) => [
  card(0, 0, 900, 70, fill, title, "#ffffff", 28, true),
  card(0, 78, 900, 36, "#F5F3ED", subtitle, INK, 14),
];

// One architecture layer: a tinted band, its name, and three component cards.
const layer = (y: number, name: string, tint: string, solid: string, parts: string[]) => [
  card(0, y, 900, 120, tint),
  card(16, y + 35, 160, 50, solid, name, "#ffffff", 15, true),
  ...parts.map((part, i) => card(200 + i * 232, y + 20, 210, 80, "#ffffff", part, INK, 15, true)),
];

// A titled panel with a coloured heading strip and a writing area.
const panel = (x: number, y: number, w: number, h: number, heading: string, hint: string, solid: string, tint: string) => [
  card(x, y, w, h, tint),
  card(x + 10, y + 10, w - 20, 42, solid, heading, "#ffffff", 16, true),
  card(x + 10, y + 62, w - 20, h - 72, "#ffffff", hint, "#5b666b", 14),
];

TEMPLATES.unshift(
  make("Professional Studio", "Application architecture", "Layered system with components and data flow.", [
    ...banner("Application architecture", "Replace each card with your own components", "#202A2E"),
    ...layer(140, "Presentation", "#E3ECF7", "#3F6495", ["🌐 Web app", "📱 Mobile app", "🛠️ Admin dashboard"]),
    ...layer(300, "Application", "#DDEBE5", "#3D8277", ["🚪 API gateway", "🔐 Auth service", "⚙️ Business logic"]),
    ...layer(460, "Data", "#F7E3DA", "#B5654B", ["🐘 PostgreSQL", "⚡ Redis cache", "🗂️ File storage"]),
    ...layer(620, "Operations", "#EDE7F3", "#6F5B7E", ["☁️ Cloud hosting", "🔁 CI/CD", "📈 Monitoring"]),
    arrow(537, 244, 537, 316), arrow(537, 404, 537, 476), arrow(769, 404, 769, 476),
    label(550, 285, "HTTPS", 13), label(550, 445, "Queries", 13), label(782, 445, "Files", 13),
  ]),
  make("Workshop Studio", "Project meeting", "Objective, agenda, ideas, decisions and actions.", [
    ...banner("🤝 Project meeting", "Date:            Facilitator:            Participants:", "#3D8277"),
    ...panel(0, 130, 440, 160, "🎯 Objective", "What must we leave with?", "#3D8277", "#DDEBE5"),
    ...panel(460, 130, 440, 160, "🗒️ Agenda", "1.\n2.\n3.", "#3F6495", "#E3ECF7"),
    ...panel(0, 310, 290, 260, "💬 Discussion", "Topics and observations", "#6F5B7E", "#EDE7F3"),
    card(320, 330, 120, 120, "#FDE68A", "💡 Idea"), card(450, 390, 120, 120, "#FBCFE8", "💡 Idea"), card(330, 450, 120, 120, "#BFDBFE", "❓ Question"),
    ...panel(610, 310, 290, 260, "✅ Decisions", "What we agreed, and why", "#B5654B", "#F7E3DA"),
    ...["Action", "Owner", "Due date"].map((head, i) => card([0, 470, 690][i], 590, [460, 210, 210][i], 40, "#202A2E", head, "#ffffff", 15, true)),
    ...[0, 1, 2].flatMap((row) => [0, 1, 2].map((i) => card([0, 470, 690][i], 638 + row * 48, [460, 210, 210][i], 42, "#ffffff"))),
  ]),
  make("Professional Studio", "ROI worksheet", "Inputs, formula and decision. Calculate by hand.", [
    ...banner("📊 Return on investment", "Sample values are examples only. Replace them and update the result.", "#3F6495"),
    ...panel(0, 130, 290, 170, "💰 Investment cost", "Example: 1,000", "#B5654B", "#F7E3DA"),
    ...panel(305, 130, 290, 170, "📈 Gain from investment", "Example: 1,400", "#3D8277", "#DDEBE5"),
    ...panel(610, 130, 290, 170, "🏁 ROI", "Example: 40%", "#3F6495", "#E3ECF7"),
    card(0, 316, 900, 56, "#202A2E", "ROI = ((Gain − Cost) ÷ Cost) × 100", "#ffffff", 20, true),
    ...panel(0, 390, 440, 200, "🧾 Assumptions", "Time period, sources, risks", "#6F5B7E", "#EDE7F3"),
    ...panel(460, 390, 440, 200, "🗳️ Decision", "Proceed, revise or stop?", "#202A2E", "#ECEDEE"),
  ]),
  make("Creative Canvas", "Team vision board", "A colourful collage for goals, values and milestones.", [
    card(0, 0, 900, 700, "#FFF4E6"),
    card(170, 24, 560, 80, "#D98265", "✨ Our team vision ✨", "#ffffff", 34, true),
    ...([
      [30, 140, 320, 200, -3, "#6C5CE7", "🚀 Our vision"], [380, 130, 230, 230, 2, "#00A896", "🎯 Our goals"],
      [640, 145, 230, 190, -2, "#F4A100", "💡 Our ideas"], [40, 375, 240, 230, 3, "#E84A7F", "❤️ Our values"],
      [310, 390, 300, 190, -2, "#2D7DD2", "🌍 Our impact"], [640, 365, 230, 240, 3, "#3D8277", "🏆 Success looks like"],
    ] as const).flatMap(([x, y, w, h, angle, fill, heading]) => [
      tilt(card(x, y, w, h, fill), angle),
      tilt(card(x + 12, y + 12, w - 24, 44, fill, heading, "#ffffff", 19, true), angle),
      tilt(card(x + 16, y + 66, w - 32, h - 82, "#ffffff", "Add your words"), angle),
    ]),
    card(120, 625, 660, 52, "#202A2E", "📅 Milestones:  Month 1  →  Month 3  →  Month 6", "#ffffff", 17, true),
    sticker(70, 80, "🌟"), sticker(780, 90, "🎨"), sticker(590, 395, "📌"),
  ])
);

TEMPLATES.unshift(...PRO_TEMPLATES);
TEMPLATES.push(...EXPANDED_TEMPLATES);
