import { randomBytes } from "node:crypto";
import { pool } from "@/backend/db/pool";

export async function createUser(label: string): Promise<string> {
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST is not set. Integration tests need a test database.");
  }
  const id = `test-${label}-${randomBytes(4).toString("hex")}`;
  await pool.query(
    `INSERT INTO "user" (id, name, email, "emailVerified")
     VALUES ($1, $2, $3, false)`,
    [id, `Test ${label}`, `${id}@example.test`]
  );
  return id;
}

export async function createWorkspace(
  ownerId: string,
  visibility: "private" | "public" = "private",
  name = "Test room"
): Promise<string> {
  const id = randomBytes(6).toString("hex");
  await pool.query(
    "INSERT INTO workspace (id, name, visibility, owner_id) VALUES ($1, $2, $3, $4)",
    [id, name, visibility, ownerId]
  );
  await pool.query(
    "INSERT INTO workspace_member (workspace_id, user_id, role) VALUES ($1, $2, 'owner')",
    [id, ownerId]
  );
  return id;
}

export async function addMember(workspaceId: string, userId: string): Promise<void> {
  await pool.query(
    "INSERT INTO workspace_member (workspace_id, user_id, role) VALUES ($1, $2, 'member')",
    [workspaceId, userId]
  );
}

// Deleting a user also deletes their workspaces and memberships (ON DELETE CASCADE).
export async function deleteUsers(ids: string[]): Promise<void> {
  await pool.query(`DELETE FROM "user" WHERE id = ANY($1)`, [ids]);
}
