import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { PATCH } from "@/app/api/rooms/[roomId]/access/route";
import { GET, PUT } from "@/app/api/rooms/[roomId]/board/route";
import {
  answerJoinRequest,
  canEditBoard,
  setEveryoneCanEdit,
  setMemberCanEdit,
} from "@/backend/services/access";
import { acceptInvitation, createInvitation, getWorkspaceRole } from "@/backend/services/invitations";
import { leaveWorkspace, removeMember } from "@/backend/services/workspaces";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
const loginAs = (id: string) => getSession.mockResolvedValue({ user: { id } } as never);
let owner: string;
let member: string;
let newcomer: string;
let roomId: string;

const context = () => ({ params: Promise.resolve({ roomId }) });
const url = () => `http://localhost:3000/api/rooms/${roomId}`;
const access = (body: object) =>
  PATCH(new Request(`${url()}/access`, { method: "PATCH", body: JSON.stringify(body) }), context());
const save = () =>
  PUT(new Request(`${url()}/board`, { method: "PUT", body: '{"elements":[],"version":0}' }), context());

beforeAll(async () => {
  owner = await createUser("owner");
  member = await createUser("member");
  newcomer = await createUser("newcomer");
  roomId = await createWorkspace(owner);
  await addMember(roomId, member);
});

afterAll(async () => {
  await deleteUsers([owner, member, newcomer]);
  await pool.end();
});

describe("room access", () => {
  it("lets only the owner change access", async () => {
    loginAs(member);
    expect((await access({ action: "everyone", canEdit: false })).status).toBe(403);
  });

  it("stops a view-only member saving, but not reading", async () => {
    loginAs(owner);
    expect((await access({ action: "member", userId: member, canEdit: false })).status).toBe(204);

    loginAs(member);
    expect((await save()).status).toBe(403);
    const response = await GET(new Request(`${url()}/board`), context());
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Can-Edit")).toBe("false");
  });

  it("applies 'everyone view only' to people who join later", async () => {
    loginAs(owner);
    await access({ action: "everyone", canEdit: false });
    await acceptInvitation((await createInvitation(roomId, owner)).token, newcomer);
    expect(await canEditBoard(roomId, newcomer)).toBe(false);
    expect(await canEditBoard(roomId, owner)).toBe(true);
  });

  it("keeps a blocked user out until unblocked", async () => {
    loginAs(owner);
    const { token } = await createInvitation(roomId, owner);
    expect((await access({ action: "block", userId: member })).status).toBe(204);
    expect(await getWorkspaceRole(roomId, member)).toBeNull();
    expect(await acceptInvitation(token, member)).toBeNull();

    await access({ action: "unblock", userId: member });
    expect(await acceptInvitation(token, member)).not.toBeNull();
  });

  it("does not let the owner be blocked", async () => {
    loginAs(owner);
    expect((await access({ action: "block", userId: owner })).status).toBe(404);
  });

  it("preserves per-member view-only restriction across leave, remove, and block/unblock rejoin", async () => {
    const rOwner = await createUser("l1-owner");
    const restricted = await createUser("l1-restricted");
    const normal = await createUser("l1-normal");
    try {
      const rId = await createWorkspace(rOwner);
      await addMember(rId, restricted);
      await addMember(rId, normal);

      // Restrict `restricted` while room default remains `new_members_can_edit = true`.
      expect(await setMemberCanEdit(rId, restricted, false)).toBe(true);
      expect(await canEditBoard(rId, restricted)).toBe(false);

      // 1) Voluntary leave + valid invite rejoin + admission.
      expect(await leaveWorkspace(rId, restricted)).toBe("left");
      const invite1 = await createInvitation(rId, rOwner);
      expect(await acceptInvitation(invite1.token, restricted)).toMatchObject({ waiting: true });
      expect(await answerJoinRequest(rId, restricted, true)).toBe(true);
      expect(await canEditBoard(rId, restricted)).toBe(false);

      // API also refuses board save.
      loginAs(restricted);
      expect(
        (
          await PUT(
            new Request(`http://localhost:3000/api/rooms/${rId}/board`, {
              method: "PUT",
              body: '{"elements":[],"version":0}',
            }),
            { params: Promise.resolve({ roomId: rId }) }
          )
        ).status
      ).toBe(403);

      // 2) Removal + rejoin still keeps restriction.
      expect(await removeMember(rId, restricted)).toBe(true);
      const invite2 = await createInvitation(rId, rOwner);
      expect(await acceptInvitation(invite2.token, restricted)).toMatchObject({ waiting: true });
      expect(await answerJoinRequest(rId, restricted, true)).toBe(true);
      expect(await canEditBoard(rId, restricted)).toBe(false);

      // 3) Block + unblock + rejoin still keeps restriction.
      loginAs(rOwner);
      expect(
        (
          await PATCH(
            new Request(`http://localhost:3000/api/rooms/${rId}/access`, {
              method: "PATCH",
              body: JSON.stringify({ action: "block", userId: restricted }),
            }),
            { params: Promise.resolve({ roomId: rId }) }
          )
        ).status
      ).toBe(204);
      expect(
        (
          await PATCH(
            new Request(`http://localhost:3000/api/rooms/${rId}/access`, {
              method: "PATCH",
              body: JSON.stringify({ action: "unblock", userId: restricted }),
            }),
            { params: Promise.resolve({ roomId: rId }) }
          )
        ).status
      ).toBe(204);
      const invite3 = await createInvitation(rId, rOwner);
      expect(await acceptInvitation(invite3.token, restricted)).toMatchObject({ waiting: true });
      expect(await answerJoinRequest(rId, restricted, true)).toBe(true);
      expect(await canEditBoard(rId, restricted)).toBe(false);

      // Unrestricted member leaves and rejoins with edit rights intact.
      expect(await leaveWorkspace(rId, normal)).toBe("left");
      const invite4 = await createInvitation(rId, rOwner);
      expect(await acceptInvitation(invite4.token, normal)).toMatchObject({ waiting: true });
      expect(await answerJoinRequest(rId, normal, true)).toBe(true);
      expect(await canEditBoard(rId, normal)).toBe(true);

      // setEveryoneCanEdit(false) leaves existing workspace_view_only rows intact.
      await setEveryoneCanEdit(rId, false);
      const keptRows = await pool.query(
        "SELECT user_id FROM workspace_view_only WHERE workspace_id = $1",
        [rId]
      );
      expect(keptRows.rows.map((r) => r.user_id)).toEqual([restricted]);

      // setEveryoneCanEdit(true) clears all individual restrictions.
      await setEveryoneCanEdit(rId, true);
      const clearedRows = await pool.query(
        "SELECT user_id FROM workspace_view_only WHERE workspace_id = $1",
        [rId]
      );
      expect(clearedRows.rowCount).toBe(0);

      expect(await leaveWorkspace(rId, restricted)).toBe("left");
      const invite5 = await createInvitation(rId, rOwner);
      expect(await acceptInvitation(invite5.token, restricted)).toMatchObject({ waiting: true });
      expect(await answerJoinRequest(rId, restricted, true)).toBe(true);
      expect(await canEditBoard(rId, restricted)).toBe(true);

      // Explicit re-grant via setMemberCanEdit(true) also clears restriction permanently.
      expect(await setMemberCanEdit(rId, restricted, false)).toBe(true);
      expect(await setMemberCanEdit(rId, restricted, true)).toBe(true);
      expect(await leaveWorkspace(rId, restricted)).toBe("left");
      const invite6 = await createInvitation(rId, rOwner);
      expect(await acceptInvitation(invite6.token, restricted)).toMatchObject({ waiting: true });
      expect(await answerJoinRequest(rId, restricted, true)).toBe(true);
      expect(await canEditBoard(rId, restricted)).toBe(true);

      // Owner cannot be restricted or added to workspace_view_only.
      expect(await setMemberCanEdit(rId, rOwner, false)).toBe(false);
      expect(await canEditBoard(rId, rOwner)).toBe(true);
      const ownerRestricted = await pool.query(
        "SELECT 1 FROM workspace_view_only WHERE workspace_id = $1 AND user_id = $2",
        [rId, rOwner]
      );
      expect(ownerRestricted.rowCount).toBe(0);

      // Workspace deletion cascades workspace_view_only cleanly.
      expect(await setMemberCanEdit(rId, restricted, false)).toBe(true);
      await pool.query("DELETE FROM workspace WHERE id = $1", [rId]);
      const afterDel = await pool.query(
        "SELECT 1 FROM workspace_view_only WHERE workspace_id = $1",
        [rId]
      );
      expect(afterDel.rowCount).toBe(0);
    } finally {
      await deleteUsers([rOwner, restricted, normal]);
    }
  });

  it("serializes answerJoinRequest with setEveryoneCanEdit(false) so admitted members cannot bypass view-only", async () => {
    const rOwner = await createUser("l1-race-owner");
    const joiner = await createUser("l1-race-joiner");
    const blocker = await pool.connect();
    try {
      const rId = await createWorkspace(rOwner);
      await pool.query("INSERT INTO join_request (workspace_id, user_id) VALUES ($1, $2)", [
        rId,
        joiner,
      ]);

      // Hold the workspace row lock inside a transaction updating everyone to view-only.
      await blocker.query("BEGIN");
      await blocker.query("SELECT 1 FROM workspace WHERE id = $1 FOR UPDATE", [rId]);
      await blocker.query("UPDATE workspace SET new_members_can_edit = false WHERE id = $1", [rId]);
      await blocker.query(
        "UPDATE workspace_member SET can_edit = false WHERE workspace_id = $1 AND role <> 'owner'",
        [rId]
      );

      // Start admitting `joiner` concurrently — it must block on the workspace row lock.
      const admitPromise = answerJoinRequest(rId, joiner, true);
      await new Promise((resolve) => setTimeout(resolve, 60));

      // Commit view-only switch; admitPromise now executes against committed state.
      await blocker.query("COMMIT");
      expect(await admitPromise).toBe(true);
      expect(await canEditBoard(rId, joiner)).toBe(false);
    } finally {
      await blocker.query("ROLLBACK").catch(() => {});
      blocker.release();
      await deleteUsers([rOwner, joiner]);
    }
  });
});
