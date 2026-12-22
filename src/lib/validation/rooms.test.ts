import { describe, expect, it } from "vitest";
import { createRoomSchema } from "./rooms";

describe("createRoomSchema", () => {
  it("accepts a valid name and defaults visibility to private", () => {
    const result = createRoomSchema.safeParse({ roomName: "Design team" });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      roomName: "Design team",
      visibility: "private",
    });
  });

  it("trims spaces around the name", () => {
    const result = createRoomSchema.safeParse({ roomName: "  Team  " });
    expect(result.data?.roomName).toBe("Team");
  });

  it("rejects names shorter than 3 characters", () => {
    expect(createRoomSchema.safeParse({ roomName: "ab" }).success).toBe(false);
    expect(createRoomSchema.safeParse({ roomName: "  a  " }).success).toBe(false);
  });

  it("accepts exactly 80 characters but rejects 81", () => {
    expect(createRoomSchema.safeParse({ roomName: "x".repeat(80) }).success).toBe(true);
    expect(createRoomSchema.safeParse({ roomName: "x".repeat(81) }).success).toBe(false);
  });

  it("rejects missing or non-string names", () => {
    expect(createRoomSchema.safeParse({}).success).toBe(false);
    expect(createRoomSchema.safeParse({ roomName: 123 }).success).toBe(false);
    expect(createRoomSchema.safeParse(null).success).toBe(false);
  });

  it("rejects an unknown visibility value", () => {
    const result = createRoomSchema.safeParse({
      roomName: "Valid name",
      visibility: "everyone",
    });
    expect(result.success).toBe(false);
  });

  it("drops fields the client should not control (mass assignment)", () => {
    const result = createRoomSchema.safeParse({
      roomName: "Valid name",
      owner_id: "someone-else",
      role: "admin",
    });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty("owner_id");
    expect(result.data).not.toHaveProperty("role");
  });
});