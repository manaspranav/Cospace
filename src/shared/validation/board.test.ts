import { describe, expect, it } from "vitest";
import { bottomLayer, inLayerOrder, topLayer } from "../domain/board-layers";
import { saveBoardSchema } from "./board";

const accepts = (element: object) =>
  saveBoardSchema.safeParse({ elements: [element], version: 0 }).success;

const path = { id: "a", type: "path", color: "#000000", width: 3, points: [[1, 2]] };
const rect = { id: "b", type: "rect", color: "#000000", width: 3, x: 0, y: 0, w: 10, h: 10 };
const text = { id: "c", type: "text", color: "#000000", size: 20, x: 0, y: 0, text: "Hi" };

describe("board objects", () => {
  it("still accepts objects saved by the old editor", () => {
    for (const element of [path, rect, text]) expect(accepts(element)).toBe(true);
  });

  it("accepts the new settings", () => {
    expect(accepts({ ...path, endArrow: true, dashed: true, opacity: 0.5 })).toBe(true);
    expect(accepts({ ...rect, shape: "star", fill: "#8b5cf6", rotation: 45, z: 2 })).toBe(true);
    expect(accepts({ ...rect, shape: "sticky", text: "Idea", bold: true, groupId: "g1" })).toBe(true);
    expect(accepts({ ...text, font: "serif", align: "center", w: 200, background: "#ffffff" })).toBe(true);
  });

  it("accepts an uploaded image but not a web address", () => {
    const image = { id: "d", type: "image", color: "#000000", x: 0, y: 0, w: 10, h: 10 };
    expect(accepts({ ...image, imageId: "123e4567-e89b-12d3-a456-426614174000.png" })).toBe(true);
    expect(accepts({ ...image, imageId: "https://evil.example/a.png" })).toBe(false);
  });

  it("rejects unknown or unsafe values", () => {
    expect(accepts({ ...rect, shape: "hexagon" })).toBe(false);
    expect(accepts({ ...rect, fill: "url(https://evil.example)" })).toBe(false);
    expect(accepts({ ...text, font: "Comic Sans" })).toBe(false);
    expect(accepts({ ...text, onclick: "alert(1)" })).toBe(false);
    expect(accepts({ ...path, opacity: 2 })).toBe(false);
  });
});

describe("layers", () => {
  const items = [{ id: "a" }, { id: "b", z: -1 }, { id: "c" }, { id: "d", z: 5 }];

  it("orders by layer and otherwise keeps list order", () => {
    expect(inLayerOrder(items).map((item) => item.id)).toEqual(["b", "a", "c", "d"]);
  });

  it("finds the layers above and below everything", () => {
    expect(topLayer(items)).toBe(6);
    expect(bottomLayer(items)).toBe(-2);
  });
});