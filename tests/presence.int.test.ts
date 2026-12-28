import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { POST } from "@/app/api/rooms/[roomId]/presence/route";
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

function checkIn(headers: Record<string, string> = {}) {
  return POST(
    new Request(`http://localhost:3000/api/rooms/${roomId}/presence`, { method: "POST", headers }),
    { params: Promise.resolve({ roomId }) }
  );
}

async function onlineIds(): Promise<string[]> {
  const data = await (await checkIn()).json();
  return data.online.map((person: { userId: string }) => person.userId).sort();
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
  await pool.query("UPDATE workspace_member SET last_seen_at = NULL WHERE workspace_id = $1", [roomId]);
  loginAs(owner);
});

describe("POST /api/rooms/[roomId]/presence", () => {
  it("lists only the caller when nobody else is around", async () => {
    expect(await onlineIds()).toEqual([owner]);
  });

  it("lists everyone who checked in recently", async () => {
    await checkIn();
    loginAs(member);
    expect(await onlineIds()).toEqual([owner, member].sort());
  });

  it("drops someone not seen for a while", async () => {
    await pool.query(
      `UPDATE workspace_member SET last_seen_at = now() - interval '1 minute'
       WHERE workspace_id = $1 AND user_id = $2`,
      [roomId, member]
    );
    expect(await onlineIds()).toEqual([owner]);
  });

  it("refuses a logged-out visitor", async () => {
    loginAs(null);
    expect((await checkIn()).status).toBe(401);
  });

  it("hides the room from an outsider", async () => {
    loginAs(outsider);
    expect((await checkIn()).status).toBe(404);
  });

  it("refuses a request from another website", async () => {
    expect((await checkIn({ Origin: "https://evil.example" })).status).toBe(403);
  });
});
