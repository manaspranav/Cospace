import { describe, expect, it } from "vitest";
import { saveBoardSchema } from "@/shared/validation/board";
import { TEMPLATES } from "./board-templates";

describe("templates", () => {
  it.each(TEMPLATES)("$name can be saved as ordinary board objects", ({ elements }) => {
    expect(saveBoardSchema.safeParse({ elements, version: 0 }).success).toBe(true);
    expect(new Set(elements.map((item) => item.id)).size).toBe(elements.length);
  });
});
