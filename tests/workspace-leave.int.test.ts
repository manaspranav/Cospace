import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { DELETE as leaveRoute } from "@/app/api/rooms/[roomId]/leave/route";
import { GET as boardGet } from "@/app/api/rooms/[roomId]/board/route";
import { GET as chatGet } from "@/app/api/rooms/[roomId]/chat/route";
import RoomPage from "@/app/room/[roomId]/page";
import { answerJoinRequest } from "@/backend/services/access";
import {
  acceptInvitation,
  createInvitation,
  getWorkspaceRole,
} from "@/backend/services/invitations";
import {
  deleteWorkspace,
  listWorkspacesForUser,
  setWorkspaceArchived,
} from "@/backend/services/workspaces";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
const userIds: string[] = [];
let owner: string;
let memberA: string;
let memberB: string;
let outsider: string;
let roomId: string;
let inviteId: string;
let inviteToken: string;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(
    userId ? ({ user: { id: userId, name: "Test User", email: "t@example.com" } } as never) : null
  );
}

function callLeave(id = roomId, headers: Record<string, string> = {}) {
  return leaveRoute(
    new Request(`http://localhost:3000/api/rooms/${id}/leave`, {
      method: "DELETE",
      headers,
    }),
    { params: Promise.resolve({ roomId: id }) }
  );
}

beforeAll(async () => {
  owner = await createUser("leave-owner");
  memberA = await createUser("leave-a");
  memberB = await createUser("leave-b");
  outsider = await createUser("leave-out");
  userIds.push(owner, memberA, memberB, outsider);
  roomId = await createWorkspace(owner, "private");
  await pool.query(
    `INSERT INTO board (workspace_id, elements, version) VALUES ($1, $2::jsonb, 1)`,
    [roomId, JSON.stringify([{ id: "n1", type: "text", color: "#292333", size: 18, x: 0, y: 0, text: "Saved" }])]
  );
  await pool.query(
    `INSERT INTO chat_message (workspace_id, sender_id, body) VALUES ($1, $2, 'Keep this message')`,
    [roomId, memberA]
  );
});

afterAll(async () => {
  await deleteUsers(userIds);
  await pool.end();
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  await setWorkspaceArchived(roomId, owner, false);
  await pool.query(
    `DELETE FROM workspace_block WHERE workspace_id = $1`,
    [roomId]
  );
  await pool.query(
    `DELETE FROM join_request WHERE workspace_id = $1`,
    [roomId]
  );
  await pool.query(
    `INSERT INTO workspace_member (workspace_id, user_id, role)
     VALUES ($1, $2, 'member'), ($1, $3, 'member')
     ON CONFLICT (workspace_id, user_id) DO NOTHING`,
    [roomId, memberA, memberB]
  );
  const inv = await createInvitation(roomId, owner);
  inviteId = inv.id;
  inviteToken = inv.token;
  loginAs(memberA);
});

describe("DELETE /api/rooms/[roomId]/leave", () => {
  it("refuses logged-out visitors and cross-origin requests", async () => {
    loginAs(null);
    expect((await callLeave()).status).toBe(401);
    loginAs(memberA);
    expect((await callLeave(roomId, { Origin: "https://evil.example" })).status).toBe(403);
    expect(await getWorkspaceRole(roomId, memberA)).toBe("member");
  });

  it("prevents the workspace owner from leaving their own workspace", async () => {
    loginAs(owner);
    const res = await callLeave();
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error.toLowerCase()).toContain("owner");
    expect(await getWorkspaceRole(roomId, owner)).toBe("owner");
  });

  it("returns 404 for outsiders and malformed room IDs", async () => {
    loginAs(outsider);
    expect((await callLeave()).status).toBe(404);
    expect((await callLeave("not-valid")).status).toBe(404);
  });

  it("removes only the leaving member while keeping workspace, data, other members, and invites intact", async () => {
    const res = await callLeave();
    expect(res.status).toBe(204);

    // Leaving user disappears from their workspace lists.
    expect((await listWorkspacesForUser(memberA)).some((w) => w.id === roomId)).toBe(false);
    expect(await getWorkspaceRole(roomId, memberA)).toBeNull();

    // Owner and other member are completely unaffected.
    expect(await getWorkspaceRole(roomId, owner)).toBe("owner");
    expect(await getWorkspaceRole(roomId, memberB)).toBe("member");
    expect((await listWorkspacesForUser(owner)).some((w) => w.id === roomId)).toBe(true);
    expect((await listWorkspacesForUser(memberB)).some((w) => w.id === roomId)).toBe(true);

    // Workspace board, messages, and invite links remain intact.
    const boardRow = await pool.query("SELECT elements FROM board WHERE workspace_id = $1", [roomId]);
    expect(boardRow.rows[0].elements).toHaveLength(1);
    const msgRow = await pool.query("SELECT body FROM chat_message WHERE workspace_id = $1", [roomId]);
    expect(msgRow.rows[0].body).toBe("Keep this message");
    const invRow = await pool.query("SELECT revoked_at FROM invitation WHERE id = $1", [inviteId]);
    expect(invRow.rows[0].revoked_at).toBeNull();

    // User is NOT permanently blocked.
    const blockRow = await pool.query(
      "SELECT 1 FROM workspace_block WHERE workspace_id = $1 AND user_id = $2",
      [roomId, memberA]
    );
    expect(blockRow.rowCount).toBe(0);
  });

  it("revokes immediate access to old room URL, board API, and chat API after leaving", async () => {
    expect((await callLeave()).status).toBe(204);

    await expect(
      RoomPage({ params: Promise.resolve({ roomId }) })
    ).rejects.toMatchObject({ digest: expect.stringContaining("404") });

    const boardRes = await boardGet(
      new Request(`http://localhost:3000/api/rooms/${roomId}/board`),
      { params: Promise.resolve({ roomId }) }
    );
    expect(boardRes.status).toBe(404);

    const chatRes = await chatGet(
      new Request(`http://localhost:3000/api/rooms/${roomId}/chat`),
      { params: Promise.resolve({ roomId }) }
    );
    expect(chatRes.status).toBe(404);
  });

  it("allows rejoining via a valid invitation link without duplicate memberships", async () => {
    expect((await callLeave()).status).toBe(204);

    const accept = await acceptInvitation(inviteToken, memberA);
    expect(accept).toEqual({
      workspaceId: roomId,
      alreadyMember: false,
      waiting: true,
    });

    expect(await answerJoinRequest(roomId, memberA, true)).toBe(true);
    expect(await getWorkspaceRole(roomId, memberA)).toBe("member");
    expect((await listWorkspacesForUser(memberA)).some((w) => w.id === roomId)).toBe(true);

    // Accepting the invite again while already a member does not duplicate membership.
    const second = await acceptInvitation(inviteToken, memberA);
    expect(second).toEqual({ workspaceId: roomId, alreadyMember: true });
    const countRow = await pool.query(
      "SELECT count(*)::int AS c FROM workspace_member WHERE workspace_id = $1 AND user_id = $2",
      [roomId, memberA]
    );
    expect(countRow.rows[0].c).toBe(1);
  });

  it("blocks rejoining archived or deleted workspaces", async () => {
    const tempRoom = await createWorkspace(owner, "private");
    await pool.query(
      `INSERT INTO workspace_member (workspace_id, user_id, role) VALUES ($1, $2, 'member')`,
      [tempRoom, memberA]
    );
    const tempInvite = await createInvitation(tempRoom, owner);

    // Member leaves.
    expect((await callLeave(tempRoom)).status).toBe(204);

    // Owner archives: cannot rejoin via invite or leave again.
    await setWorkspaceArchived(tempRoom, owner, true);
    expect(await acceptInvitation(tempInvite.token, memberA)).toBeNull();
    expect((await callLeave(tempRoom)).status).toBe(404);

    // Owner deletes permanently: cannot rejoin.
    expect(await deleteWorkspace(tempRoom, owner)).toBe(true);
    expect(await acceptInvitation(tempInvite.token, memberA)).toBeNull();
    expect((await callLeave(tempRoom)).status).toBe(404);
  });
});
