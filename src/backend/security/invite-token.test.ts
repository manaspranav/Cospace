import { describe, expect, it } from "vitest";
import { generateInviteToken, hashInviteToken } from "./invite-token";

describe("generateInviteToken", () => {
  it("makes a 43-character URL-safe token", () => {
    const { token } = generateInviteToken();
    expect(token).toHaveLength(43);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("makes a different token every time", () => {
    const tokens = new Set(Array.from({ length: 100 }, () => generateInviteToken().token));
    expect(tokens.size).toBe(100);
  });

  it("returns the hash that matches the token", () => {
    const { token, tokenHash } = generateInviteToken();
    expect(tokenHash).toBe(hashInviteToken(token));
  });

  it("never stores the token itself as its hash", () => {
    const { token, tokenHash } = generateInviteToken();
    expect(tokenHash).not.toBe(token);
    expect(tokenHash).not.toContain(token);
  });
});

describe("hashInviteToken", () => {
  it("is SHA-256 in hex (checked against a known test vector)", () => {
    expect(hashInviteToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("gives the same hash for the same token and a different one otherwise", () => {
    expect(hashInviteToken("token-one")).toBe(hashInviteToken("token-one"));
    expect(hashInviteToken("token-one")).not.toBe(hashInviteToken("token-two"));
  });
});
