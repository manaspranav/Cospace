import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { DELETE } from "@/app/api/rooms/[roomId]/invitations/[invitationId]/route";
import { createInvitation } from "@/backend/services/invitations";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let member: string;
let otherOwner: string;
let roomId: string;
let otherRoomId: string;
let invitationId: string;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

function revoke(room = roomId, id = invitationId, headers: Record<string, string> = {}) {
  return DELETE(
    new Request(`http://localhost:3000/api/rooms/${room}/invitations/${id}`, {
      method: "DELETE",
      headers,
    }),
    { params: Promise.resolve({ roomId: room, invitationId: id }) }
  );
}

async function revokedAt(): Promise<Date | null> {
  const { rows } = await pool.query("SELECT revoked_at FROM invitation WHERE id = $1", [invitationId]);
  return rows[0].revoked_at;
}

beforeAll(async () => {
  owner = await createUser("owner");
  member = await createUser("member");
  otherOwner = await createUser("other");
  roomId = await createWorkspace(owner);
  otherRoomId = await createWorkspace(otherOwner);
  await addMember(roomId, member);
});

afterAll(async () => {
  await deleteUsers([owner, member, otherOwner]);
  await pool.end();
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  invitationId = (await createInvitation(roomId, owner)).id;
});

describe("DELETE /api/rooms/[roomId]/invitations/[invitationId]", () => {
  it.each([
    ["a logged-out visitor", () => null, 401],
    ["a non-member", () => otherOwner, 404],
    ["an ordinary member", () => member, 403],
  ])("refuses %s and leaves the link active", async (_label, user, status) => {
    loginAs(user());
    expect((await revoke()).status).toBe(status);
    expect(await revokedAt()).toBeNull();
  });

  it("refuses a request from another website", async () => {
    loginAs(owner);
    const response = await revoke(roomId, invitationId, { Origin: "https://evil.example" });
    expect(response.status).toBe(403);
    expect(await revokedAt()).toBeNull();
  });

  it("stops another room's owner revoking this link through their own room", async () => {
    loginAs(otherOwner);
    expect((await revoke(otherRoomId)).status).toBe(404);
    expect(await revokedAt()).toBeNull();
  });

  it("answers 404 for an unknown or malformed invitation ID", async () => {
    loginAs(owner);
    expect((await revoke(roomId, "00000000-0000-4000-8000-000000000000")).status).toBe(404);
    expect((await revoke(roomId, "nonsense")).status).toBe(404);
  });

  it("lets the owner revoke, and keeps the first time when repeated", async () => {
    loginAs(owner);
    expect((await revoke()).status).toBe(204);
    const first = await revokedAt();
    expect(first).toBeInstanceOf(Date);

    expect((await revoke()).status).toBe(204);
    expect(await revokedAt()).toEqual(first);
  });
});
