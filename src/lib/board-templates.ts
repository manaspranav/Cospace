import type { BoardElement } from "@/lib/validation/board";

const INK = "#241c3d";

function note(id: string, x: number, y: number, fill: string, text = ""): BoardElement {
  return { id, type: "rect", shape: "sticky", color: INK, fill, width: 0, x, y, w: 160, h: 160, size: 18, text };
}

function title(id: string, x: number, y: number, text: string): BoardElement {
  return { id, type: "text", color: INK, size: 24, bold: true, x, y, text };
}

function columns(names: string[], fills: string[]): BoardElement[] {
  return names.flatMap((name, i): BoardElement[] => {
    const x = i * 220;
    return [
      { id: `col-${i}`, type: "rect", shape: "rounded", color: "#c4b5fd", fill: "#faf9ff", width: 2, x, y: 0, w: 200, h: 460 },
      title(`title-${i}`, x + 20, 40, name),
      note(`first-${i}`, x + 20, 70, fills[i]),
      note(`second-${i}`, x + 20, 250, fills[i]),
    ];
  });
}

// Ready-made starting points. The IDs are replaced when a template is added.
export const TEMPLATES: { name: string; elements: BoardElement[] }[] = [
  { name: "Kanban board", elements: columns(["To do", "Doing", "Done"], ["#bfdbfe", "#fde68a", "#bbf7d0"]) },
  { name: "Retrospective", elements: columns(["Went well", "To improve", "Actions"], ["#bbf7d0", "#fbcfe8", "#bfdbfe"]) },
  {
    name: "Brainstorm",
    elements: [
      { id: "topic", type: "rect", shape: "ellipse", color: "#6d28d9", fill: "#f4f1fc", width: 3, x: 200, y: 200, w: 200, h: 120, text: "Main idea", size: 22 },
      note("a", 20, 20, "#fde68a"),
      note("b", 220, 0, "#fbcfe8"),
      note("c", 420, 20, "#bfdbfe"),
      note("d", 20, 340, "#bbf7d0"),
      note("e", 220, 360, "#fde68a"),
      note("f", 420, 340, "#fbcfe8"),
    ],
  },
];
