import { pool } from "@/lib/db";

export type WorkspaceSummary = {
  id: string;
  name: string;
  role: string;
  createdAt: Date;
};

// Every active workspace the given user belongs to, newest membership first.
export async function listWorkspacesForUser(
  userId: string
): Promise<WorkspaceSummary[]> {
  const { rows } = await pool.query(
    `SELECT w.id, w.name, m.role, w.created_at AS "createdAt"
     FROM workspace_member m
     JOIN workspace w ON w.id = m.workspace_id
     WHERE m.user_id = $1 AND w.archived_at IS NULL
     ORDER BY m.joined_at DESC
     LIMIT 100`,
    [userId]
  );
  return rows;
}

// The archived rooms this user owns, most recently archived first.
export async function listArchivedWorkspaces(
  ownerId: string
): Promise<{ id: string; name: string }[]> {
  const { rows } = await pool.query(
    `SELECT id, name FROM workspace
     WHERE owner_id = $1 AND archived_at IS NOT NULL
     ORDER BY archived_at DESC
     LIMIT 100`,
    [ownerId]
  );
  return rows;
}

// Archives or restores a room. Only its owner can: the check is in the SQL.
// Archiving also revokes the invite links.
export async function setWorkspaceArchived(
  workspaceId: string,
  ownerId: string,
  archived: boolean
): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query(
      `UPDATE workspace
       SET archived_at = CASE WHEN $3::boolean THEN now() END
       WHERE id = $1 AND owner_id = $2`,
      [workspaceId, ownerId, archived]
    );
    if (rowCount && archived) {
      await client.query(
        "UPDATE invitation SET revoked_at = now() WHERE workspace_id = $1 AND revoked_at IS NULL",
        [workspaceId]
      );
    }
    await client.query("COMMIT");
    return rowCount === 1;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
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

// Everyone in a room, owner first. The caller must already have checked membership.
export async function listMembers(
  workspaceId: string
): Promise<{ userId: string; name: string; role: string }[]> {
  const { rows } = await pool.query(
    `SELECT u.id AS "userId", u.name, m.role
     FROM workspace_member m
     JOIN "user" u ON u.id = m.user_id
     WHERE m.workspace_id = $1
     ORDER BY (m.role = 'owner') DESC, m.joined_at`,
    [workspaceId]
  );
  return rows;
}

// Removes a member and revokes the room's invite links, so they can't rejoin
// with an old one. The caller must already have checked ownership.
export async function removeMember(workspaceId: string, userId: string): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Links first: this waits for any join that is in progress to finish.
    await client.query(
      "UPDATE invitation SET revoked_at = now() WHERE workspace_id = $1 AND revoked_at IS NULL",
      [workspaceId]
    );
    const { rowCount } = await client.query(
      "DELETE FROM workspace_member WHERE workspace_id = $1 AND user_id = $2 AND role = 'member'",
      [workspaceId, userId]
    );
    // If nobody was removed, keep the links as they were.
    await client.query(rowCount ? "COMMIT" : "ROLLBACK");
    return rowCount === 1;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}