import { describe, expect, it } from "vitest";
import { detectImageType } from "./image-type";

const bytes = (...values: number[]) => new Uint8Array(values);

describe("detectImageType", () => {
  it("recognises the four allowed formats", () => {
    expect(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("png");
    expect(detectImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpg");
    expect(detectImageType(new TextEncoder().encode("GIF89a"))).toBe("gif");
    expect(detectImageType(new TextEncoder().encode("RIFF0000WEBP"))).toBe("webp");
  });

  it("refuses other content", () => {
    expect(detectImageType(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(detectImageType(new TextEncoder().encode("RIFF0000WAVE"))).toBeNull();
    expect(detectImageType(bytes())).toBeNull();
  });
});
