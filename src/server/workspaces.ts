import { pool } from "@/lib/db";

export type WorkspaceSummary = {
  id: string;
  name: string;
  role: string;
  createdAt: Date;
};

// Every workspace the given user belongs to, newest membership first.
export async function listWorkspacesForUser(
  userId: string
): Promise<WorkspaceSummary[]> {
  const { rows } = await pool.query(
    `SELECT w.id, w.name, m.role, w.created_at AS "createdAt"
     FROM workspace_member m
     JOIN workspace w ON w.id = m.workspace_id
     WHERE m.user_id = $1
     ORDER BY m.joined_at DESC
     LIMIT 100`,
    [userId]
  );
  return rows;
}

// Changes a room's name. The caller must already have checked ownership.
export async function renameWorkspace(workspaceId: string, name: string): Promise<boolean> {
  const { rowCount } = await pool.query("UPDATE workspace SET name = $1 WHERE id = $2", [
    name,
    workspaceId,
  ]);
  return rowCount === 1;
}

// A room's name. The caller must already have checked membership.
export async function getWorkspaceName(workspaceId: string): Promise<string | null> {
  const { rows } = await pool.query("SELECT name FROM workspace WHERE id = $1", [workspaceId]);
  return rows[0]?.name ?? null;
}