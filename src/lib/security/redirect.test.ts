import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect";

const invitePath = `/invite/${"a".repeat(43)}`;

describe("safeNextPath", () => {
  it("allows an invite page", () => {
    expect(safeNextPath(invitePath)).toBe(invitePath);
  });

  it.each([
    ["nothing", null],
    ["an empty value", ""],
    ["another page", "/create-room"],
    ["a full web address", `https://evil.example${invitePath}`],
    ["an address starting with //", `//evil.example${invitePath}`],
    ["a short token", "/invite/abc"],
    ["extra path after the token", `${invitePath}/../../account`],
    ["extra text after the token", `${invitePath}?next=https://evil.example`],
  ])("falls back to /workspaces for %s", (_label, value) => {
    expect(safeNextPath(value)).toBe("/workspaces");
  });
});
