import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { hashInviteToken } from "@/backend/security/invite-token";
import { POST } from "@/app/api/rooms/[roomId]/invitations/route";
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

function post(id = roomId, headers: Record<string, string> = {}) {
  return POST(
    new Request(`http://localhost:3000/api/rooms/${id}/invitations`, {
      method: "POST",
      headers,
    }),
    { params: Promise.resolve({ roomId: id }) }
  );
}

async function invitations() {
  const { rows } = await pool.query("SELECT * FROM invitation WHERE workspace_id = $1", [roomId]);
  return rows;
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
  await pool.query("DELETE FROM invitation WHERE workspace_id = $1", [roomId]);
});

describe("POST /api/rooms/[roomId]/invitations", () => {
  it.each([
    ["a logged-out visitor", () => null, 401],
    ["a non-member", () => outsider, 404],
    ["an ordinary member", () => member, 403],
  ])("refuses %s and creates nothing", async (_label, user, status) => {
    loginAs(user());
    expect((await post()).status).toBe(status);
    expect(await invitations()).toHaveLength(0);
  });

  it("answers 404 for a missing or malformed room ID", async () => {
    loginAs(owner);
    expect((await post("000000000000")).status).toBe(404);
    expect((await post("not-a-room")).status).toBe(404);
  });

  it("refuses a request from another website", async () => {
    loginAs(owner);
    expect((await post(roomId, { Origin: "https://evil.example" })).status).toBe(403);
    expect(await invitations()).toHaveLength(0);
  });

  it("gives the owner a link and stores only the token hash", async () => {
    loginAs(owner);
    const response = await post();
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = await response.json();
    const url = new URL(body.inviteUrl);
    expect(url.origin).toBe("http://localhost:3000");
    const token = url.pathname.replace("/invite/", "");
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const rows = await invitations();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: body.id,
      created_by: owner,
      token_hash: hashInviteToken(token),
      role: "member",
      max_uses: 10,
      use_count: 0,
      revoked_at: null,
    });
    expect(JSON.stringify(rows[0])).not.toContain(token);

    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    expect(rows[0].expires_at - rows[0].created_at).toBe(sevenDays);
  });
});
