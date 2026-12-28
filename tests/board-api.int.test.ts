import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { GET, PUT } from "@/app/api/rooms/[roomId]/board/route";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let member: string;
let outsider: string;
let roomId: string;

const line = { id: "a", type: "path", color: "#000000", width: 3, points: [[1, 2], [3, 4]] };

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

const url = () => `http://localhost:3000/api/rooms/${roomId}/board`;
const context = () => ({ params: Promise.resolve({ roomId }) });
const load = () => GET(new Request(url()), context());

function save(body: unknown, headers: Record<string, string> = {}) {
  return PUT(
    new Request(url(), {
      method: "PUT",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    context()
  );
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
  await pool.query("DELETE FROM board WHERE workspace_id = $1", [roomId]);
  await pool.query("UPDATE workspace SET archived_at = NULL WHERE id = $1", [roomId]);
  loginAs(member);
});

describe("/api/rooms/[roomId]/board", () => {
  it("gives a member an empty board at first", async () => {
    const response = await load();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ elements: [], version: 0 });
  });

  it("lets a member save and load a drawing", async () => {
    expect((await save({ elements: [line], version: 0 })).status).toBe(200);
    expect(await (await load()).json()).toEqual({ elements: [line], version: 1 });
  });

  it("refuses a logged-out visitor", async () => {
    loginAs(null);
    expect((await load()).status).toBe(401);
    expect((await save({ elements: [], version: 0 })).status).toBe(401);
  });

  it("hides the board from an outsider", async () => {
    loginAs(outsider);
    expect((await load()).status).toBe(404);
    expect((await save({ elements: [], version: 0 })).status).toBe(404);
  });

  it("hides the board of an archived room", async () => {
    await pool.query("UPDATE workspace SET archived_at = now() WHERE id = $1", [roomId]);
    expect((await load()).status).toBe(404);
    expect((await save({ elements: [], version: 0 })).status).toBe(404);
  });

  it("refuses a save from another website", async () => {
    const response = await save({ elements: [], version: 0 }, { Origin: "https://evil.example" });
    expect(response.status).toBe(403);
  });

  it("refuses an out-of-date save", async () => {
    await save({ elements: [], version: 0 });
    expect((await save({ elements: [line], version: 0 })).status).toBe(409);
  });

  it.each([
    ["a body that is not JSON", "nope"],
    ["a missing version", { elements: [] }],
    ["an unknown element type", { elements: [{ ...line, type: "video" }], version: 0 }],
    ["a colour that is not a hex code", { elements: [{ ...line, color: "red" }], version: 0 }],
    ["an unexpected field", { elements: [{ ...line, extra: true }], version: 0 }],
  ])("rejects %s", async (_label, body) => {
    expect((await save(body)).status).toBe(400);
  });

  it("rejects a body that is too large", async () => {
    expect((await save("x".repeat(1_000_001))).status).toBe(413);
  });
});