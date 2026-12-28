import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { POST } from "@/app/api/invitations/accept/route";
import { createInvitation } from "@/backend/services/invitations";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let guest: string;
let roomId: string;
let token: string;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

function post(body: string, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost:3000/api/invitations/accept", {
      method: "POST",
      headers,
      body,
    })
  );
}

async function isMember(): Promise<boolean> {
  const { rowCount } = await pool.query(
    "SELECT 1 FROM workspace_member WHERE workspace_id = $1 AND user_id = $2",
    [roomId, guest]
  );
  return rowCount === 1;
}

beforeAll(async () => {
  owner = await createUser("owner");
  guest = await createUser("guest");
  roomId = await createWorkspace(owner);
});

afterAll(async () => {
  await deleteUsers([owner, guest]);
  await pool.end();
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  await pool.query("DELETE FROM workspace_member WHERE workspace_id = $1 AND user_id = $2", [
    roomId,
    guest,
  ]);
  token = (await createInvitation(roomId, owner)).token;
  loginAs(guest);
});

describe("POST /api/invitations/accept", () => {
  it("lets a logged-in user join with a valid token", async () => {
    const response = await post(JSON.stringify({ token }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ roomId, alreadyMember: false, waiting: true });
    expect(await isMember()).toBe(false); // waiting for the owner
  });

  it("refuses a logged-out visitor", async () => {
    loginAs(null);
    expect((await post(JSON.stringify({ token }))).status).toBe(401);
    expect(await isMember()).toBe(false);
  });

  it("refuses a request from another website", async () => {
    const response = await post(JSON.stringify({ token }), { Origin: "https://evil.example" });
    expect(response.status).toBe(403);
    expect(await isMember()).toBe(false);
  });

  it("answers 400 for a body that is not JSON", async () => {
    expect((await post("not json")).status).toBe(400);
  });

  it.each([
    ["no token", {}],
    ["a badly shaped token", { token: "short" }],
    ["an unknown token", { token: "a".repeat(43) }],
  ])("gives the same 404 for %s", async (_label, body) => {
    const response = await post(JSON.stringify(body));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "This invite link is not valid." });
    expect(await isMember()).toBe(false);
  });
});
