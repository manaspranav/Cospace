import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import WorkspacesPage from "@/app/workspaces/page";
import { listWorkspacesForUser } from "@/backend/services/workspaces";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
const userIds: string[] = [];
let alice: string;
let bob: string;
let carol: string;
let aliceFirst: string;
let aliceSecond: string;
let bobRoom: string;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

beforeAll(async () => {
  alice = await createUser("alice");
  bob = await createUser("bob");
  carol = await createUser("carol");
  userIds.push(alice, bob, carol);

  aliceFirst = await createWorkspace(alice, "private", "Alice first room");
  aliceSecond = await createWorkspace(alice, "private", "Alice second room");
  await pool.query(
    "UPDATE workspace_member SET joined_at = now() - interval '1 day' WHERE workspace_id = $1",
    [aliceFirst]
  );
  bobRoom = await createWorkspace(bob, "private", "Bob private room");
  await addMember(bobRoom, alice);
});

afterAll(async () => {
  await deleteUsers(userIds);
  await pool.end();
});

describe("listWorkspacesForUser", () => {
  it("returns only the workspaces the user belongs to, newest membership first", async () => {
    const rooms = await listWorkspacesForUser(alice);
    expect(rooms.map((r) => r.id)).toEqual([bobRoom, aliceSecond, aliceFirst]);
  });

  it("reports the user's own role in each workspace", async () => {
    const rooms = await listWorkspacesForUser(alice);
    const roles = Object.fromEntries(rooms.map((r) => [r.id, r.role]));
    expect(roles[aliceFirst]).toBe("owner");
    expect(roles[bobRoom]).toBe("member");
  });

  it("never includes workspaces of other users", async () => {
    const bobs = await listWorkspacesForUser(bob);
    expect(bobs.map((r) => r.id)).toEqual([bobRoom]);
  });

  it("returns an empty list for a user with no workspaces", async () => {
    expect(await listWorkspacesForUser(carol)).toEqual([]);
  });
});

describe("workspaces page", () => {
  it("redirects a logged-out visitor to the login page", async () => {
    loginAs(null);
    await expect(WorkspacesPage()).rejects.toMatchObject({
      digest: expect.stringContaining("/login"),
    });
  });

  it("shows the user's rooms with links, and nobody else's", async () => {
    loginAs(bob);
    const html = renderToStaticMarkup(await WorkspacesPage());
    expect(html).toContain("Bob private room");
    expect(html).toContain(`/room/${bobRoom}`);
    expect(html).not.toContain("Alice first room");
    expect(html).not.toContain(aliceFirst);
  });

  it("shows an empty message when the user has no workspaces", async () => {
    loginAs(carol);
    const html = renderToStaticMarkup(await WorkspacesPage());
    expect(html).toContain("not in any workspace yet");
  });

  it("escapes HTML in room names", async () => {
    const evil = await createWorkspace(carol, "private", "<script>alert(1)</script>");
    loginAs(carol);
    const html = renderToStaticMarkup(await WorkspacesPage());
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
    await pool.query("DELETE FROM workspace WHERE id = $1", [evil]);
  });
});
