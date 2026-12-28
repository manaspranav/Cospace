import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { PATCH as changeAccess } from "@/app/api/rooms/[roomId]/access/route";
import { POST as archive } from "@/app/api/rooms/[roomId]/archive/route";
import { DELETE as leave } from "@/app/api/rooms/[roomId]/leave/route";
import { POST as askToken } from "@/app/api/rooms/[roomId]/meeting-token/route";
import { DELETE as remove } from "@/app/api/rooms/[roomId]/members/[userId]/route";
import { DELETE as deleteRoom } from "@/app/api/rooms/[roomId]/route";
import { endMeeting } from "@/backend/services/meeting";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

const removeParticipant = vi.hoisted(() => vi.fn());
const updateParticipant = vi.hoisted(() => vi.fn());
vi.mock("livekit-server-sdk", async (original) => ({
  ...(await original<typeof import("livekit-server-sdk")>()),
  RoomServiceClient: class {
    removeParticipant = removeParticipant;
    updateParticipant = updateParticipant;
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
  updateParticipant.mockReset();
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

  it("treats HTTP 404 / not_found from LiveKit as already absent (204)", async () => {
    const { roomId, member } = await room();
    const notFoundErr = Object.assign(new Error("missing"), { status: 404, code: "not_found" });
    removeParticipant.mockRejectedValue(notFoundErr);
    const res = await remove(request("DELETE"), context({ roomId, userId: member }));
    expect(res.status).toBe(204);
  });

  it("surfaces a warning (200) instead of silent 204 when LiveKit fails on remove, block, leave, archive, delete, or screen-share", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const outage = Object.assign(new Error("service unavailable"), { status: 503, code: "unavailable" });
      const timeoutErr = Object.assign(new Error("The operation timed out."), { name: "TimeoutError" });

      // 1) Remove member
      const r1 = await room();
      removeParticipant.mockRejectedValueOnce(outage);
      const remRes = await remove(request("DELETE"), context({ roomId: r1.roomId, userId: r1.member }));
      expect(remRes.status).toBe(200);
      expect(await remRes.json()).toMatchObject({ meetingDisconnectFailed: true, warning: expect.any(String) });

      // 2) Block member
      const r2 = await room();
      removeParticipant.mockRejectedValueOnce(new Error("fetch failed"));
      const blkRes = await changeAccess(request("PATCH", { action: "block", userId: r2.member }), context({ roomId: r2.roomId }));
      expect(blkRes.status).toBe(200);
      expect(await blkRes.json()).toMatchObject({ meetingDisconnectFailed: true, warning: expect.any(String) });

      // 3) Screen-share permission sync (member + everyone)
      const r3 = await room();
      updateParticipant.mockRejectedValueOnce(timeoutErr);
      const permRes = await changeAccess(
        request("PATCH", { action: "member", userId: r3.member, canEdit: false }),
        context({ roomId: r3.roomId })
      );
      expect(permRes.status).toBe(200);
      expect(await permRes.json()).toMatchObject({ meetingPermissionsSyncFailed: true, warning: expect.any(String) });

      // 4) Leave workspace
      const r4 = await room();
      loginAs(r4.member);
      removeParticipant.mockRejectedValueOnce(Object.assign(new Error("unauthorized"), { status: 401 }));
      const leaveRes = await leave(request("DELETE"), context({ roomId: r4.roomId }));
      expect(leaveRes.status).toBe(200);
      expect(await leaveRes.json()).toMatchObject({ meetingDisconnectFailed: true, warning: expect.any(String) });

      // 5) Archive workspace (partial failure: 1 absent 404, 1 outage 503)
      const r5 = await room();
      loginAs(r5.owner);
      removeParticipant
        .mockRejectedValueOnce(Object.assign(new Error("missing"), { status: 404, code: "not_found" }))
        .mockRejectedValueOnce(outage);
      const endResult = await endMeeting(r5.roomId);
      expect(endResult).toEqual({ ok: false, failedCount: 1 });

      removeParticipant.mockRejectedValue(outage);
      const archRes = await archive(request("POST"), context({ roomId: r5.roomId }));
      expect(archRes.status).toBe(200);
      expect(await archRes.json()).toMatchObject({ meetingDisconnectFailed: true, warning: expect.any(String) });

      // 6) Delete workspace
      const r6 = await room();
      const { rows } = await pool.query("SELECT name FROM workspace WHERE id = $1", [r6.roomId]);
      removeParticipant.mockRejectedValue(outage);
      const delRes = await deleteRoom(
        request("DELETE", { confirmName: rows[0].name }),
        context({ roomId: r6.roomId })
      );
      expect(delRes.status).toBe(200);
      expect(await delRes.json()).toMatchObject({ meetingDisconnectFailed: true, warning: expect.any(String) });
      const check = await pool.query("SELECT 1 FROM workspace WHERE id = $1", [r6.roomId]);
      expect(check.rowCount).toBe(0);

      expect(errSpy).toHaveBeenCalled();
    } finally {
      errSpy.mockRestore();
    }
  });
});
