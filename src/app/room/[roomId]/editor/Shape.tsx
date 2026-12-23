import { boundsOf, center } from "@/lib/board-geometry";
import { shapePath } from "@/lib/board-shapes";
import type { BoardElement } from "@/lib/validation/board";

// Draws one object from the board.
export default function Shape({ element }: { element: BoardElement }) {
  const box = boundsOf(element);
  const [cx, cy] = center(box);
  return (
    <g
      data-id={element.id}
      opacity={element.opacity ?? 1}
      transform={`rotate(${element.rotation ?? 0} ${cx} ${cy})`}
    >
      {element.type === "text" ? (
        <text x={element.x} y={element.y} fontSize={element.size} fill={element.color} className="select-none">
          {element.text}
        </text>
      ) : element.type === "rect" ? (
        <path
          d={shapePath(element.shape ?? "rectangle", box)}
          fill={element.fill ?? "transparent"}
          stroke={element.color}
          strokeWidth={element.width}
          strokeLinejoin="round"
        />
      ) : (
        [element.color, "transparent"].map((stroke) => (
          // The second, wider line is invisible and makes thin strokes easy to click.
          <polyline
            key={stroke}
            points={(element.points.length === 1 ? [element.points[0], element.points[0]] : element.points).join(" ")}
            fill="none"
            stroke={stroke}
            strokeWidth={stroke === "transparent" ? 16 : element.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))
      )}
    </g>
  );
}
