import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { DELETE, POST } from "@/app/api/rooms/[roomId]/archive/route";
import { acceptInvitation, createInvitation, getWorkspaceRole } from "@/backend/services/invitations";
import { listArchivedWorkspaces, listWorkspacesForUser } from "@/backend/services/workspaces";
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

function call(handler: typeof POST, headers: Record<string, string> = {}) {
  return handler(
    new Request(`http://localhost:3000/api/rooms/${roomId}/archive`, {
      method: handler === POST ? "POST" : "DELETE",
      headers,
    }),
    { params: Promise.resolve({ roomId }) }
  );
}

async function isArchived(): Promise<boolean> {
  const { rows } = await pool.query("SELECT archived_at FROM workspace WHERE id = $1", [roomId]);
  return rows[0].archived_at !== null;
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
  await pool.query("UPDATE workspace SET archived_at = NULL WHERE id = $1", [roomId]);
  loginAs(owner);
});

describe("room archive", () => {
  it("lets the owner archive: the room is hidden and old links stop working", async () => {
    const { token } = await createInvitation(roomId, owner);

    expect((await call(POST)).status).toBe(204);
    expect(await getWorkspaceRole(roomId, owner)).toBeNull();
    expect(await getWorkspaceRole(roomId, member)).toBeNull();
    expect(await listWorkspacesForUser(member)).toEqual([]);
    expect((await listArchivedWorkspaces(owner)).map((room) => room.id)).toEqual([roomId]);
    expect(await acceptInvitation(token, outsider)).toBeNull();
  });

  it("lets the owner restore, with members kept", async () => {
    await call(POST);
    expect((await call(DELETE)).status).toBe(204);
    expect(await getWorkspaceRole(roomId, member)).toBe("member");
  });

  it("refuses a logged-out visitor", async () => {
    loginAs(null);
    expect((await call(POST)).status).toBe(401);
    expect(await isArchived()).toBe(false);
  });

  it("refuses a request from another website", async () => {
    expect((await call(POST, { Origin: "https://evil.example" })).status).toBe(403);
    expect(await isArchived()).toBe(false);
  });

  it("refuses to let a member archive", async () => {
    loginAs(member);
    expect((await call(POST)).status).toBe(403);
    expect(await isArchived()).toBe(false);
  });

  it("hides the room from an outsider", async () => {
    loginAs(outsider);
    expect((await call(POST)).status).toBe(404);
    expect(await isArchived()).toBe(false);
  });

  it("refuses to let a member restore", async () => {
    await call(POST);
    loginAs(member);
    expect((await call(DELETE)).status).toBe(404);
    expect(await isArchived()).toBe(true);
  });
});