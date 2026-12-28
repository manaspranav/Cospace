import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { POST, PUT } from "@/app/api/rooms/[roomId]/presence/route";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let outsider: string;
let roomId: string;

function loginAs(userId: string) {
  getSession.mockResolvedValue({ user: { id: userId } } as never);
}

const context = () => ({ params: Promise.resolve({ roomId }) });
const url = () => `http://localhost:3000/api/rooms/${roomId}/presence`;

function react(reaction: string, headers: Record<string, string> = {}) {
  return PUT(
    new Request(url(), { method: "PUT", headers, body: JSON.stringify({ reaction }) }),
    context()
  );
}

async function shownReaction(): Promise<string | null> {
  const response = await POST(new Request(url(), { method: "POST" }), context());
  return (await response.json()).online[0].reaction;
}

beforeAll(async () => {
  owner = await createUser("owner");
  outsider = await createUser("outsider");
  roomId = await createWorkspace(owner);
});

afterAll(async () => {
  await deleteUsers([owner, outsider]);
  await pool.end();
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  await pool.query(
    "UPDATE workspace_member SET reaction = NULL, reacted_at = NULL WHERE workspace_id = $1",
    [roomId]
  );
  loginAs(owner);
});

describe("reactions", () => {
  it("shows a new reaction", async () => {
    expect((await react("🎉")).status).toBe(204);
    expect(await shownReaction()).toBe("🎉");
  });

  it("accepts the newer reactions", async () => {
    expect((await react("🚀")).status).toBe(204);
    expect(await shownReaction()).toBe("🚀");
  });

  it("stops showing an old reaction", async () => {
    await react("👍");
    await pool.query(
      "UPDATE workspace_member SET reacted_at = now() - interval '1 minute' WHERE workspace_id = $1",
      [roomId]
    );
    expect(await shownReaction()).toBeNull();
  });

  it("rejects anything outside the list", async () => {
    expect((await react("hello")).status).toBe(400);
    expect(await shownReaction()).toBeNull();
  });

  it("refuses an outsider", async () => {
    loginAs(outsider);
    expect((await react("👍")).status).toBe(404);
  });

  it("refuses a request from another website", async () => {
    expect((await react("👍", { Origin: "https://evil.example" })).status).toBe(403);
  });
});
