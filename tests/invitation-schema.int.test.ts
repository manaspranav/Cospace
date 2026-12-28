import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

const userIds: string[] = [];
let owner: string;
let workspaceId: string;

type InvitationOverrides = Partial<{
  workspace_id: string;
  token_hash: string;
  role: string;
  max_uses: number;
  use_count: number;
}>;

async function insertInvitation(overrides: InvitationOverrides = {}) {
  const id = randomBytes(8).toString("hex");
  const tokenHash = overrides.token_hash ?? randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO invitation
       (id, workspace_id, token_hash, created_by, expires_at, role, max_uses, use_count)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      overrides.workspace_id ?? workspaceId,
      tokenHash,
      owner,
      expiresAt,
      overrides.role ?? "member",
      overrides.max_uses ?? 10,
      overrides.use_count ?? 0,
    ]
  );
  return { id, token_hash: tokenHash };
}

beforeAll(async () => {
  owner = await createUser("owner");
  userIds.push(owner);
  workspaceId = await createWorkspace(owner);
});

afterAll(async () => {
  await deleteUsers(userIds);
  await pool.end();
});

describe("invitation table", () => {
  it("applies safe defaults: member role, 10 uses, 0 used, not revoked", async () => {
    const row = await insertInvitation();
    const { rows } = await pool.query(
      "SELECT role, max_uses, use_count, revoked_at FROM invitation WHERE id = $1",
      [row.id]
    );
    expect(rows[0]).toEqual({ role: "member", max_uses: 10, use_count: 0, revoked_at: null });
  });

  it("refuses an invitation that would grant the owner role", async () => {
    await expect(insertInvitation({ role: "owner" })).rejects.toMatchObject({ code: "23514" });
  });

  it("refuses a duplicate token hash", async () => {
    const first = await insertInvitation();
    await expect(insertInvitation({ token_hash: first.token_hash })).rejects.toMatchObject({
      code: "23505",
    });
  });

  it("refuses impossible use counts", async () => {
    await expect(insertInvitation({ max_uses: 0 })).rejects.toMatchObject({ code: "23514" });
    await expect(insertInvitation({ use_count: -1 })).rejects.toMatchObject({ code: "23514" });
  });

  it("refuses an invitation for a workspace that does not exist", async () => {
    await expect(insertInvitation({ workspace_id: "000000000000" })).rejects.toMatchObject({
      code: "23503",
    });
  });

  it("deletes a workspace's invitations when the workspace is deleted", async () => {
    const temp = await createWorkspace(owner, "private", "Temporary room");
    const row = await insertInvitation({ workspace_id: temp });
    await pool.query("DELETE FROM workspace WHERE id = $1", [temp]);
    const { rowCount } = await pool.query("SELECT 1 FROM invitation WHERE id = $1", [row.id]);
    expect(rowCount).toBe(0);
  });
});
