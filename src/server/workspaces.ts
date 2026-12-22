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
