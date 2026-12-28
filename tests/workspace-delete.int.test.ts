import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { DELETE } from "@/app/api/rooms/[roomId]/route";
import { POST as acceptInvite } from "@/app/api/invitations/accept/route";
import {
  acceptInvitation,
  createInvitation,
  getInvitationWorkspaceState,
  getWorkspaceRole,
} from "@/backend/services/invitations";
import {
  listArchivedWorkspaces,
  listWorkspacesForUser,
  setWorkspaceArchived,
} from "@/backend/services/workspaces";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let member: string;
let outsider: string;
let roomId: string;
const roomName = "Delete Test Room";

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

function del(body: object, headers: Record<string, string> = {}) {
  return DELETE(
    new Request(`http://localhost:3000/api/rooms/${roomId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ roomId }) }
  );
}

beforeAll(async () => {
  owner = await createUser("del-owner");
  member = await createUser("del-member");
  outsider = await createUser("del-outsider");
});

afterAll(async () => {
  await deleteUsers([owner, member, outsider]);
  await pool.end();
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  roomId = await createWorkspace(owner, "private", roomName);
  await addMember(roomId, member);
  loginAs(owner);
});

describe("DELETE /api/rooms/[roomId] & archived invite states", () => {
  it("refuses logged-out, cross-origin, member, and outsider delete attempts", async () => {
    loginAs(null);
    expect((await del({ confirmName: roomName })).status).toBe(401);

    loginAs(owner);
    expect(
      (await del({ confirmName: roomName }, { Origin: "https://evil.example" })).status
    ).toBe(403);

    loginAs(member);
    expect((await del({ confirmName: roomName })).status).toBe(403);

    loginAs(outsider);
    expect((await del({ confirmName: roomName })).status).toBe(404);

    expect(await getWorkspaceRole(roomId, owner)).toBe("owner");
  });

  it("requires matching workspace confirmation name", async () => {
    expect((await del({ confirmName: "Wrong Name" })).status).toBe(400);
    expect(await getWorkspaceRole(roomId, owner)).toBe("owner");
  });

  it("permanently deletes workspace, cascades records, and invalidates invites", async () => {
    const { token } = await createInvitation(roomId, owner);
    expect(await getInvitationWorkspaceState(token)).toBe("active");

    expect((await del({ confirmName: roomName })).status).toBe(204);

    expect(await getWorkspaceRole(roomId, owner)).toBeNull();
    expect((await listWorkspacesForUser(owner)).map((w) => w.id)).not.toContain(roomId);
    expect((await listArchivedWorkspaces(owner)).map((w) => w.id)).not.toContain(roomId);
    expect(await getInvitationWorkspaceState(token)).toBe("invalid");
    expect(await acceptInvitation(token, outsider)).toBeNull();
  });

  it("reports archived invite distinctly and blocks new members from joining", async () => {
    const { token } = await createInvitation(roomId, owner);
    await setWorkspaceArchived(roomId, owner, true);

    expect(await getInvitationWorkspaceState(token)).toBe("archived");
    loginAs(outsider);
    const res = await acceptInvite(
      new Request("http://localhost:3000/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      })
    );
    expect(res.status).toBe(410);
    const data = await res.json();
    expect(data.archived).toBe(true);
    expect(data.error).toContain("archived");
  });
});
