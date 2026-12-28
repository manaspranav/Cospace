import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import RoomPage from "@/app/room/[roomId]/page";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
const userIds: string[] = [];
let alice: string;
let bob: string;
let privateRoom: string;
let publicRoom: string;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

function open(roomId: string) {
  return RoomPage({ params: Promise.resolve({ roomId }) });
}

beforeAll(async () => {
  alice = await createUser("alice");
  bob = await createUser("bob");
  userIds.push(alice, bob);
  privateRoom = await createWorkspace(alice, "private");
  publicRoom = await createWorkspace(alice, "public");
});

afterAll(async () => {
  await deleteUsers(userIds);
  await pool.end();
});

describe("room page access", () => {
  it("redirects a logged-out visitor to the login page", async () => {
    loginAs(null);
    await expect(open(privateRoom)).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_REDIRECT"),
    });
    await expect(open(privateRoom)).rejects.toMatchObject({
      digest: expect.stringContaining("/login"),
    });
  });

  it("lets a member in", async () => {
    loginAs(alice);
    await expect(open(privateRoom)).resolves.toBeTruthy();
  });

  it("shows 404 to a logged-in user who is not a member", async () => {
    loginAs(bob);
    await expect(open(privateRoom)).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("denies non-members even for a public room (deny by default)", async () => {
    loginAs(bob);
    await expect(open(publicRoom)).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("answers a nonexistent room exactly like a room you may not enter", async () => {
    loginAs(bob);
    const notYours = await open(privateRoom).catch((e) => e);
    const missing = await open("000000000000").catch((e) => e);
    expect(missing.digest).toBe(notYours.digest);
  });

  it("returns 404 for a malformed room id", async () => {
    loginAs(alice);
    await expect(open("../etc/passwd")).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });
});
