import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { PATCH } from "@/app/api/rooms/[roomId]/access/route";
import { GET, PUT } from "@/app/api/rooms/[roomId]/board/route";
import { canEditBoard } from "@/backend/services/access";
import { acceptInvitation, createInvitation, getWorkspaceRole } from "@/backend/services/invitations";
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
});
