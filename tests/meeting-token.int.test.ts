import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { POST } from "@/app/api/rooms/[roomId]/meeting-token/route";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let outsider: string;
let roomId: string;

const loginAs = (id: string | null) =>
  getSession.mockResolvedValue((id ? { user: { id, name: "Tester" } } : null) as never);

const ask = (headers: Record<string, string> = {}) =>
  POST(new Request(`http://localhost:3000/api/rooms/${roomId}/meeting-token`, { method: "POST", headers }), {
    params: Promise.resolve({ roomId }),
  });

beforeAll(async () => {
  owner = await createUser("owner");
  outsider = await createUser("outsider");
  roomId = await createWorkspace(owner);
});

afterAll(async () => {
  await deleteUsers([owner, outsider]);
  await pool.end();
});

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  vi.stubEnv("LIVEKIT_URL", "wss://test.livekit.cloud");
  vi.stubEnv("LIVEKIT_API_KEY", "testkey");
  vi.stubEnv("LIVEKIT_API_SECRET", "test-secret-test-secret-test-secret");
});

describe("meeting token", () => {
  it("gives a member a short pass for this room only", async () => {
    loginAs(owner);
    const data = await (await ask()).json();
    const claims = JSON.parse(Buffer.from(data.token.split(".")[1], "base64url").toString());
    expect(claims.sub).toBe(owner);
    expect(claims.video.room).toBe(roomId);
    expect(claims.exp - claims.nbf).toBeLessThanOrEqual(120);
  });

  it("refuses outsiders, people still waiting, logged-out visitors and other websites", async () => {
    loginAs(outsider);
    expect((await ask()).status).toBe(404);
    await pool.query("INSERT INTO join_request (workspace_id, user_id) VALUES ($1, $2)", [roomId, outsider]);
    expect((await ask()).status).toBe(404);
    loginAs(null);
    expect((await ask()).status).toBe(401);
    loginAs(owner);
    expect((await ask({ Origin: "https://evil.example" })).status).toBe(403);
  });

  it("says so when LiveKit is not configured", async () => {
    vi.stubEnv("LIVEKIT_API_SECRET", "");
    loginAs(owner);
    expect((await ask()).status).toBe(503);
  });
});
