import { describe, expect, it } from "vitest";
import { cloneAll, withGroups } from "./board-groups";

const items = [{ id: "a", groupId: "g" }, { id: "b", groupId: "g" }, { id: "c" }];

describe("groups", () => {
  it("selects the whole group", () => {
    expect(withGroups(items, ["b"])).toEqual(["a", "b"]);
    expect(withGroups(items, ["c"])).toEqual(["c"]);
    expect(withGroups(items, ["gone"])).toEqual([]);
  });

  it("gives copies new IDs and a new shared group", () => {
    let n = 0;
    const [a, b, c] = cloneAll(items, () => `n${n++}`);
    expect(new Set([a.id, b.id, c.id]).size).toBe(3);
    expect(a.groupId).toBe(b.groupId);
    expect(a.groupId).not.toBe("g");
    expect(c.groupId).toBeUndefined();
  });
});