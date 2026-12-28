import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { POST } from "@/app/api/rooms/route";
import { createUser, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
const userIds: string[] = [];
let alice: string;
let bob: string;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost:3000/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

async function countRooms(name: string) {
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM workspace WHERE name = $1", [name]);
  return rows[0].n as number;
}

beforeAll(async () => {
  alice = await createUser("alice");
  bob = await createUser("bob");
  userIds.push(alice, bob);
});

afterAll(async () => {
  await deleteUsers(userIds);
  await pool.end();
});

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
});

describe("POST /api/rooms", () => {
  it("rejects a logged-out request with 401 and creates nothing", async () => {
    loginAs(null);
    const response = await post({ roomName: "Logged out room" });
    expect(response.status).toBe(401);
    expect(await countRooms("Logged out room")).toBe(0);
  });

  it("creates the room and makes the logged-in user its owner", async () => {
    loginAs(alice);
    const response = await post({ roomName: "Alice room" });
    expect(response.status).toBe(200);
    const { roomId } = await response.json();

    const room = await pool.query("SELECT owner_id, visibility FROM workspace WHERE id = $1", [roomId]);
    expect(room.rows[0]).toEqual({ owner_id: alice, visibility: "private" });

    const member = await pool.query(
      "SELECT role FROM workspace_member WHERE workspace_id = $1 AND user_id = $2",
      [roomId, alice]
    );
    expect(member.rows).toEqual([{ role: "owner" }]);
  });

  it("ignores an owner_id forged in the request body", async () => {
    loginAs(alice);
    const response = await post({ roomName: "Forged owner room", owner_id: bob, role: "member" });
    expect(response.status).toBe(200);
    const { roomId } = await response.json();

    const room = await pool.query("SELECT owner_id FROM workspace WHERE id = $1", [roomId]);
    expect(room.rows[0].owner_id).toBe(alice);

    const bobMember = await pool.query(
      "SELECT 1 FROM workspace_member WHERE workspace_id = $1 AND user_id = $2",
      [roomId, bob]
    );
    expect(bobMember.rowCount).toBe(0);
  });

  it("rejects an invalid body with 400 and creates nothing", async () => {
    loginAs(alice);
    expect((await post({ roomName: "ab" })).status).toBe(400);
    expect((await post("not json")).status).toBe(400);
    expect(await countRooms("ab")).toBe(0);
  });

  it("rejects a request from another website with 403 and creates nothing", async () => {
    loginAs(alice);
    const response = await post({ roomName: "Cross site room" }, { Origin: "https://evil.example" });
    expect(response.status).toBe(403);
    expect(await countRooms("Cross site room")).toBe(0);
  });

  it("returns a generic 500, logs the real error, and leaves nothing behind when the database fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    loginAs("user-that-does-not-exist");

    const response = await post({ roomName: "Ghost room" });
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(text).toContain("Could not create the room.");
    expect(text).not.toMatch(/violates|foreign key|workspace_owner_id_fkey/i);
    expect(consoleError).toHaveBeenCalled();
    expect(await countRooms("Ghost room")).toBe(0);

    consoleError.mockRestore();
  });
});
