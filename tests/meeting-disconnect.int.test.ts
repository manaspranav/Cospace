import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { PATCH as changeAccess } from "@/app/api/rooms/[roomId]/access/route";
import { POST as archive } from "@/app/api/rooms/[roomId]/archive/route";
import { POST as askToken } from "@/app/api/rooms/[roomId]/meeting-token/route";
import { DELETE as remove } from "@/app/api/rooms/[roomId]/members/[userId]/route";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

const removeParticipant = vi.hoisted(() => vi.fn());
vi.mock("livekit-server-sdk", async (original) => ({
  ...(await original<typeof import("livekit-server-sdk")>()),
  RoomServiceClient: class {
    removeParticipant = removeParticipant;
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const users: string[] = [];
const loginAs = (id: string) =>
  vi.mocked(auth.api.getSession).mockResolvedValue({ user: { id, name: "Tester" } } as never);

async function room() {
  const owner = await createUser("owner");
  const member = await createUser("member");
  users.push(owner, member);
  const roomId = await createWorkspace(owner);
  await addMember(roomId, member);
  loginAs(owner);
  return { roomId, owner, member };
}

const request = (method: string, body?: unknown) =>
  new Request("http://localhost:3000/api", { method, body: body ? JSON.stringify(body) : undefined });
const context = <T>(params: T) => ({ params: Promise.resolve(params) });
const droppedFrom = (roomId: string, userId: string) =>
  expect(removeParticipant).toHaveBeenCalledWith(roomId, userId, { revokeTokenTs: expect.any(BigInt) });

beforeEach(() => {
  removeParticipant.mockReset();
  vi.stubEnv("LIVEKIT_URL", "wss://test.livekit.cloud");
  vi.stubEnv("LIVEKIT_API_KEY", "testkey");
  vi.stubEnv("LIVEKIT_API_SECRET", "test-secret-test-secret-test-secret");
});

afterAll(async () => {
  await deleteUsers(users);
  await pool.end();
});

describe("leaving the meeting when access is lost", () => {
  it("disconnects a blocked member and refuses them a new token", async () => {
    const { roomId, member } = await room();
    const res = await changeAccess(request("PATCH", { action: "block", userId: member }), context({ roomId }));
    expect(res.status).toBe(204);
    droppedFrom(roomId, member);
    loginAs(member);
    expect((await askToken(request("POST"), context({ roomId }))).status).toBe(404);
  });

  it("disconnects a removed member, even if LiveKit reports an error", async () => {
    const { roomId, member } = await room();
    removeParticipant.mockRejectedValue(new Error("participant does not exist"));
    const res = await remove(request("DELETE"), context({ roomId, userId: member }));
    expect(res.status).toBe(204);
    droppedFrom(roomId, member);
  });

  it("disconnects everyone when the room is archived", async () => {
    const { roomId, owner, member } = await room();
    expect((await archive(request("POST"), context({ roomId }))).status).toBe(204);
    droppedFrom(roomId, owner);
    droppedFrom(roomId, member);
    expect((await askToken(request("POST"), context({ roomId }))).status).toBe(404);
  });
});
