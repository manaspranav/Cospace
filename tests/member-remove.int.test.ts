import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { DELETE } from "@/app/api/rooms/[roomId]/members/[userId]/route";
import { createInvitation, getWorkspaceRole } from "@/backend/services/invitations";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let member: string;
let outsider: string;
let roomId: string;
let inviteId: string;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

function remove(userId: string, headers: Record<string, string> = {}) {
  return DELETE(
    new Request(`http://localhost:3000/api/rooms/${roomId}/members/${userId}`, {
      method: "DELETE",
      headers,
    }),
    { params: Promise.resolve({ roomId, userId }) }
  );
}

async function linkRevoked(): Promise<boolean> {
  const { rows } = await pool.query("SELECT revoked_at FROM invitation WHERE id = $1", [inviteId]);
  return rows[0].revoked_at !== null;
}

beforeAll(async () => {
  owner = await createUser("owner");
  member = await createUser("member");
  outsider = await createUser("outsider");
  roomId = await createWorkspace(owner);
});

afterAll(async () => {
  await deleteUsers([owner, member, outsider]);
  await pool.end();
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  await pool.query(
    `INSERT INTO workspace_member (workspace_id, user_id, role)
     VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING`,
    [roomId, member]
  );
  inviteId = (await createInvitation(roomId, owner)).id;
  loginAs(owner);
});

describe("DELETE /api/rooms/[roomId]/members/[userId]", () => {
  it("lets the owner remove a member and revokes invite links", async () => {
    expect((await remove(member)).status).toBe(204);
    expect(await getWorkspaceRole(roomId, member)).toBeNull();
    expect(await linkRevoked()).toBe(true);
  });

  it("refuses a logged-out visitor", async () => {
    loginAs(null);
    expect((await remove(member)).status).toBe(401);
    expect(await getWorkspaceRole(roomId, member)).toBe("member");
  });

  it("refuses a request from another website", async () => {
    expect((await remove(member, { Origin: "https://evil.example" })).status).toBe(403);
    expect(await getWorkspaceRole(roomId, member)).toBe("member");
  });

  it("refuses a member who is not the owner", async () => {
    loginAs(member);
    expect((await remove(owner)).status).toBe(403);
    expect(await getWorkspaceRole(roomId, owner)).toBe("owner");
  });

  it("hides the room from an outsider", async () => {
    loginAs(outsider);
    expect((await remove(member)).status).toBe(404);
    expect(await getWorkspaceRole(roomId, member)).toBe("member");
  });

  it.each([
    ["the owner", () => owner],
    ["someone who is not in the room", () => outsider],
  ])("does not remove %s, and keeps the links", async (_label, target) => {
    expect((await remove(target())).status).toBe(404);
    expect(await getWorkspaceRole(roomId, owner)).toBe("owner");
    expect(await linkRevoked()).toBe(false);
  });
});