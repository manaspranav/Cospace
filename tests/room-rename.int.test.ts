import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { PATCH } from "@/app/api/rooms/[roomId]/route";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let member: string;
let outsider: string;
let roomId: string;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

function rename(roomName: string, headers: Record<string, string> = {}) {
  return PATCH(
    new Request(`http://localhost:3000/api/rooms/${roomId}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ roomName }),
    }),
    { params: Promise.resolve({ roomId }) }
  );
}

async function currentName(): Promise<string> {
  const { rows } = await pool.query("SELECT name FROM workspace WHERE id = $1", [roomId]);
  return rows[0].name;
}

beforeAll(async () => {
  owner = await createUser("owner");
  member = await createUser("member");
  outsider = await createUser("outsider");
  roomId = await createWorkspace(owner);
  await addMember(roomId, member);
});

afterAll(async () => {
  await deleteUsers([owner, member, outsider]);
  await pool.end();
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  await pool.query("UPDATE workspace SET name = 'Test room' WHERE id = $1", [roomId]);
  loginAs(owner);
});

describe("PATCH /api/rooms/[roomId]", () => {
  it("lets the owner rename the room and trims spaces", async () => {
    const response = await rename("  New name  ");
    expect(response.status).toBe(200);
    expect(await currentName()).toBe("New name");
  });

  it("refuses a logged-out visitor", async () => {
    loginAs(null);
    expect((await rename("New name")).status).toBe(401);
    expect(await currentName()).toBe("Test room");
  });

  it("refuses a request from another website", async () => {
    const response = await rename("New name", { Origin: "https://evil.example" });
    expect(response.status).toBe(403);
    expect(await currentName()).toBe("Test room");
  });

  it("refuses a member who is not the owner", async () => {
    loginAs(member);
    expect((await rename("New name")).status).toBe(403);
    expect(await currentName()).toBe("Test room");
  });

  it("hides the room from an outsider", async () => {
    loginAs(outsider);
    expect((await rename("New name")).status).toBe(404);
    expect(await currentName()).toBe("Test room");
  });

  it.each(["", "ab", "a".repeat(81)])("rejects the invalid name %j", async (name) => {
    expect((await rename(name)).status).toBe(400);
    expect(await currentName()).toBe("Test room");
  });
});