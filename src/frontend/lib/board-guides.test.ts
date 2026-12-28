import { describe, expect, it } from "vitest";
import { around, snap } from "./board-guides";

const other = { x: 100, y: 100, w: 50, h: 50 };

describe("alignment guides", () => {
  it("snaps a nearby edge", () => {
    const result = snap({ x: 103, y: 300, w: 10, h: 10 }, [other], 6);
    expect(result.dx).toBe(-3);
    expect(result.dy).toBe(0);
    expect(result.guides).toEqual({ x: 100, y: undefined });
  });

  it("does nothing when everything is far away", () => {
    const result = snap({ x: 300, y: 300, w: 20, h: 20 }, [other], 6);
    expect([result.dx, result.dy]).toEqual([0, 0]);
  });

  it("boxes several objects together", () => {
    expect(around([other, { x: 0, y: 120, w: 10, h: 100 }])).toEqual({ x: 0, y: 100, w: 150, h: 120 });
  });
});
