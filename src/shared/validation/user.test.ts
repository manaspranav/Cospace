import { describe, expect, it } from "vitest";
import {
  displayNameSchema,
  MAX_DISPLAY_NAME_LENGTH,
  validateDisplayName,
} from "./user";

describe("validateDisplayName", () => {
  it("trims whitespace and accepts valid Unicode names up to 80 characters", () => {
    expect(validateDisplayName("  Asha Verma  ")).toEqual({ ok: true, value: "Asha Verma" });
    expect(validateDisplayName("आशा शर्मा")).toEqual({ ok: true, value: "आशा शर्मा" });
    expect(validateDisplayName("José O'Connor-Müller")).toEqual({
      ok: true,
      value: "José O'Connor-Müller",
    });
    expect(validateDisplayName("田中 太郎")).toEqual({ ok: true, value: "田中 太郎" });
    expect(validateDisplayName("a".repeat(MAX_DISPLAY_NAME_LENGTH))).toEqual({
      ok: true,
      value: "a".repeat(MAX_DISPLAY_NAME_LENGTH),
    });
  });

  it("rejects empty and whitespace-only names", () => {
    expect(validateDisplayName("").ok).toBe(false);
    expect(validateDisplayName("    ").ok).toBe(false);
    expect(displayNameSchema.safeParse("   ").success).toBe(false);
  });

  it("rejects names longer than 80 characters without silently truncating", () => {
    const tooLong = "x".repeat(MAX_DISPLAY_NAME_LENGTH + 1);
    const result = validateDisplayName(tooLong);
    expect(result.ok).toBe(false);
    expect(displayNameSchema.safeParse(tooLong).success).toBe(false);
  });

  it("rejects ASCII and C1 control characters", () => {
    for (const bad of ["Alice\u0000", "Alice\nBob", "Alice\r", "Alice\tBob", "Alice\u007F", "Alice\u0085"]) {
      expect(validateDisplayName(bad).ok).toBe(false);
    }
  });

  it("rejects dangerous Unicode bidirectional override, isolate, and mark characters", () => {
    for (const ch of ["\u202E", "\u202A", "\u202D", "\u2066", "\u2067", "\u2068", "\u2069", "\u200E", "\u200F", "\u061C"]) {
      expect(validateDisplayName(`Alice${ch}Owner`).ok).toBe(false);
    }
  });
});
