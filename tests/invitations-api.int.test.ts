import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { hashInviteToken } from "@/backend/security/invite-token";
import { GET, POST } from "@/app/api/rooms/[roomId]/invitations/route";
import { createInvitation, revokeInvitation } from "@/backend/services/invitations";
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

describe("GET /api/rooms/[roomId]/invitations", () => {
  function get(id = roomId) {
    return GET(new Request(`http://localhost:3000/api/rooms/${id}/invitations`), {
      params: Promise.resolve({ roomId: id }),
    });
  }

  it.each([
    ["a logged-out visitor", () => null, 401],
    ["a non-member", () => outsider, 404],
    ["an ordinary member", () => member, 403],
  ])("refuses %s", async (_label, user, status) => {
    loginAs(user());
    expect((await get()).status).toBe(status);
  });

  it("answers 404 for a missing or malformed room ID", async () => {
    loginAs(owner);
    expect((await get("000000000000")).status).toBe(404);
    expect((await get("not-a-room")).status).toBe(404);
  });

  it("returns metadata and accurate status for active, expired, exhausted, and revoked invitations without exposing secrets", async () => {
    loginAs(owner);

    const active = await createInvitation(roomId, owner);
    const revoked = await createInvitation(roomId, owner);
    const expired = await createInvitation(roomId, owner);
    const exhausted = await createInvitation(roomId, owner);

    await revokeInvitation(roomId, revoked.id);
    await pool.query(
      "UPDATE invitation SET expires_at = now() - interval '1 hour' WHERE id = $1",
      [expired.id]
    );
    await pool.query(
      "UPDATE invitation SET use_count = max_uses WHERE id = $1",
      [exhausted.id]
    );

    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const text = await res.text();
    // Never expose raw tokens or token hashes.
    for (const secret of [active.token, revoked.token, expired.token, exhausted.token]) {
      expect(text).not.toContain(secret);
      expect(text).not.toContain(hashInviteToken(secret));
    }
    expect(text).not.toContain("tokenHash");
    expect(text).not.toContain("token_hash");

    const body = JSON.parse(text) as {
      invitations: {
        id: string;
        status: string;
        useCount: number;
        maxUses: number;
        createdAt: string;
        expiresAt: string;
        revokedAt: string | null;
      }[];
    };
    expect(body.invitations).toHaveLength(4);

    const byId = new Map(body.invitations.map((item) => [item.id, item]));
    expect(byId.get(active.id)?.status).toBe("active");
    expect(byId.get(revoked.id)?.status).toBe("revoked");
    expect(byId.get(revoked.id)?.revokedAt).not.toBeNull();
    expect(byId.get(expired.id)?.status).toBe("expired");
    expect(byId.get(exhausted.id)?.status).toBe("exhausted");
    expect(byId.get(exhausted.id)?.useCount).toBe(byId.get(exhausted.id)?.maxUses);
  });
});
