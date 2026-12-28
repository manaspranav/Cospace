import { boundsOf, center, type Point } from "@/frontend/lib/board-geometry";
import { shapePath } from "@/frontend/lib/board-shapes";
import type { BoardElement } from "@/shared/validation/board";
import ChartView from "./ChartView";

// The two wings of an arrow head at `tip`, pointing away from `from`.
function arrowHead(tip: Point, from: Point, length: number) {
  const angle = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
  const wing = (turn: number) =>
    `${tip[0] - length * Math.cos(angle + turn)},${tip[1] - length * Math.sin(angle + turn)}`;
  return `${wing(0.5)} ${tip.join(",")} ${wing(-0.5)}`;
}

const FONTS = {
  sans: undefined,
  serif: "Georgia, serif",
  mono: "Consolas, monospace",
  hand: '"Segoe Print", "Comic Sans MS", cursive',
};

// The CSS for an object's text, used on the board and in the typing box.
export function textCss(element: Extract<BoardElement, { type: "rect" | "text" }>) {
  return {
    fontFamily: FONTS[element.font ?? "sans"],
    fontWeight: element.bold ? 700 : 400,
    fontStyle: element.italic ? "italic" : "normal",
    textDecoration: [element.underline && "underline", element.strike && "line-through"].filter(Boolean).join(" ") || "none",
  };
}

// Draws one object from the board.
export default function Shape({ roomId, element }: { roomId: string; element: BoardElement }) {
  const box = boundsOf(element);
  const [cx, cy] = center(box);

  let content;
  if (element.type === "chart") {
    content = <ChartView element={element} />;
  } else if (element.type === "image") {
    content = <image href={`/api/rooms/${roomId}/images/${element.imageId}`} {...box} preserveAspectRatio="xMidYMid meet" />;
  } else if (element.type === "text") {
    content = (
      <text x={element.x} y={element.y} fontSize={element.size} fill={element.color} style={textCss(element)} className="select-none">
        {element.text}
      </text>
    );
  } else if (element.type === "rect") {
    content = (
      <>
        <path
          d={shapePath(element.shape ?? "rectangle", box)}
          fill={element.fill ?? "transparent"}
          stroke={element.width ? element.color : "none"}
          strokeWidth={element.width}
          strokeLinejoin="round"
          style={element.shape === "sticky" ? { filter: "drop-shadow(0 4px 6px rgb(36 28 61 / 0.2))" } : undefined}
        />
        {element.text && (
          <foreignObject x={box.x} y={box.y} width={Math.max(box.w, 0)} height={Math.max(box.h, 0)} pointerEvents="none">
            <div
              className="flex h-full select-none items-center overflow-hidden whitespace-pre-wrap break-words p-2 leading-tight"
              style={{ ...textCss(element), color: element.textColor ?? "#292333", fontSize: element.size ?? 18 }}
            >
              <span className="w-full" style={{ textAlign: element.align ?? "center" }}>{element.text}</span>
            </div>
          </foreignObject>
        )}
      </>
    );
  } else {
    const { points, width, color } = element;
    const line = (points.length === 1 ? [points[0], points[0]] : points).join(" ");
    const pen = { fill: "none", strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round" } as const;
    const heads: [Point, Point][] = [];
    if (points.length > 1 && element.startArrow) heads.push([points[0], points[1]]);
    if (points.length > 1 && element.endArrow) heads.push([points[points.length - 1], points[points.length - 2]]);
    content = (
      <>
        <polyline points={line} stroke={color} strokeDasharray={element.dashed ? `${width * 3} ${width * 3}` : undefined} {...pen} />
        {heads.map(([tip, from], i) => (
          <polyline key={i} points={arrowHead(tip, from, 8 + width * 2)} stroke={color} {...pen} />
        ))}
        {/* A wider invisible line makes thin strokes easy to click. */}
        <polyline points={line} stroke="transparent" {...pen} strokeWidth={16} />
      </>
    );
  }

  return (
    <g data-id={element.id} opacity={element.opacity ?? 1} transform={`rotate(${element.rotation ?? 0} ${cx} ${cy})`}>
      {content}
    </g>
  );
}