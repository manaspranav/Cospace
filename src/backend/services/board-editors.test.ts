import { describe, expect, it } from "vitest";
import { stampEditors } from "./board-editors";

describe("stampEditors", () => {
  it("names only what was added or changed, and forgets deleted objects", () => {
    const before = [{ id: "same", x: 1 }, { id: "moved", x: 1 }, { id: "gone", x: 1 }];
    const after = [{ id: "same", x: 1 }, { id: "moved", x: 2 }, { id: "new", x: 1 }];
    const asha = { name: "Asha", at: "t1" };
    const ben = { name: "Ben", at: "t2" };

    expect(stampEditors(before, after, { same: asha, moved: asha, gone: asha }, "Ben", "t2")).toEqual({
      same: asha,
      moved: ben,
      new: ben,
    });
  });

  it("attaches stable userId so identical display names remain distinct", () => {
    const a = { id: "a", x: 1 };
    const b = { id: "b", x: 2 };
    const res1 = stampEditors([], [a], {}, "Alex", "t1", "user-1");
    const res2 = stampEditors([a], [a, b], res1, "Alex", "t2", "user-2");
    expect(res2.a).toEqual({ userId: "user-1", name: "Alex", at: "t1" });
    expect(res2.b).toEqual({ userId: "user-2", name: "Alex", at: "t2" });
    expect(res2.a.userId).not.toBe(res2.b.userId);
  });
});
