import { describe, expect, it } from "vitest";
import { mergeChanges } from "./board-merge";

const a = { id: "a", x: 1 };
const b = { id: "b", x: 1 };
const c = { id: "c", x: 1 };

describe("mergeChanges", () => {
  it("keeps what both people added", () => {
    expect(mergeChanges([a], [a, b], [a, c])).toEqual([a, c, b]);
  });

  it("removes only what I removed", () => {
    expect(mergeChanges([a, b], [b], [a, b, c])).toEqual([b, c]);
  });

  it("keeps their edit to something I did not touch", () => {
    const theirA = { id: "a", x: 9 };
    expect(mergeChanges([a], [a, b], [theirA])).toEqual([theirA, b]);
  });

  it("lets my edit win on the same element", () => {
    const myA = { id: "a", x: 5 };
    expect(mergeChanges([a], [myA], [{ id: "a", x: 9 }])).toEqual([myA]);
  });

  it("does not bring back something they removed", () => {
    expect(mergeChanges([a], [{ id: "a", x: 5 }], [])).toEqual([]);
  });

  it("does not duplicate an element that is already saved", () => {
    expect(mergeChanges([], [a], [{ id: "a", x: 1 }])).toEqual([a]);
  });
});