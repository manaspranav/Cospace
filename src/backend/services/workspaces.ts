import { pool } from "@/backend/db/pool";
import { deleteRoomImages } from "@/backend/services/storage";

export type WorkspaceSummary = {
  id: string;
  name: string;
  role: string;
  createdAt: Date;
  updatedAt: Date | null;
  lastActiveAt: Date | null;
  memberCount: number;
  ownerName: string;
};

export type ArchivedWorkspaceSummary = {
  id: string;
  name: string;
  createdAt: Date;
  archivedAt: Date;
  memberCount: number;
  ownerName: string;
};

// Every active workspace the given user belongs to, newest membership first.
// Uses real DB timestamps (board saves, chat messages, presence, meeting activity).
// Never fabricates timestamps when none exist.
export async function listWorkspacesForUser(
  userId: string
): Promise<WorkspaceSummary[]> {
  const { rows } = await pool.query(
    `SELECT
       w.id,
       w.name,
       m.role,
       w.created_at AS "createdAt",
       NULLIF(
         GREATEST(
           COALESCE(b.updated_at, '-infinity'::timestamptz),
           COALESCE(cm.last_at, '-infinity'::timestamptz)
         ),
         '-infinity'::timestamptz
       ) AS "updatedAt",
       NULLIF(
         GREATEST(
           COALESCE(b.updated_at, '-infinity'::timestamptz),
           COALESCE(cm.last_at, '-infinity'::timestamptz),
           COALESCE(ms.last_seen_at, '-infinity'::timestamptz),
           COALESCE(w.meeting_seen_at, '-infinity'::timestamptz)
         ),
         '-infinity'::timestamptz
       ) AS "lastActiveAt",
       COALESCE(mc.member_count, 1)::int AS "memberCount",
       COALESCE(u.name, 'Owner') AS "ownerName"
     FROM workspace_member m
     JOIN workspace w ON w.id = m.workspace_id
     LEFT JOIN "user" u ON u.id = w.owner_id
     LEFT JOIN board b ON b.workspace_id = w.id
     LEFT JOIN (
       SELECT workspace_id, max(created_at) AS last_at
       FROM chat_message
       GROUP BY workspace_id
     ) cm ON cm.workspace_id = w.id
     LEFT JOIN (
       SELECT workspace_id, max(last_seen_at) AS last_seen_at
       FROM workspace_member
       GROUP BY workspace_id
     ) ms ON ms.workspace_id = w.id
     LEFT JOIN (
       SELECT workspace_id, count(*)::int AS member_count
       FROM workspace_member
       GROUP BY workspace_id
     ) mc ON mc.workspace_id = w.id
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
): Promise<ArchivedWorkspaceSummary[]> {
  const { rows } = await pool.query(
    `SELECT
       w.id,
       w.name,
       w.created_at AS "createdAt",
       w.archived_at AS "archivedAt",
       COALESCE(mc.member_count, 1)::int AS "memberCount",
       COALESCE(u.name, 'Owner') AS "ownerName"
     FROM workspace w
     LEFT JOIN "user" u ON u.id = w.owner_id
     LEFT JOIN (
       SELECT workspace_id, count(*)::int AS member_count
       FROM workspace_member
       GROUP BY workspace_id
     ) mc ON mc.workspace_id = w.id
     WHERE w.owner_id = $1 AND w.archived_at IS NOT NULL
     ORDER BY w.archived_at DESC
     LIMIT 100`,
    [ownerId]
  );
  return rows;
}

// Archived rooms where the user is an existing (non-owner) member.
// Read-only awareness so they know the room was archived, not deleted.
export async function listArchivedSharedWorkspaces(
  userId: string
): Promise<ArchivedWorkspaceSummary[]> {
  const { rows } = await pool.query(
    `SELECT
       w.id,
       w.name,
       w.created_at AS "createdAt",
       w.archived_at AS "archivedAt",
       COALESCE(mc.member_count, 1)::int AS "memberCount",
       COALESCE(u.name, 'Owner') AS "ownerName"
     FROM workspace_member m
     JOIN workspace w ON w.id = m.workspace_id
     LEFT JOIN "user" u ON u.id = w.owner_id
     LEFT JOIN (
       SELECT workspace_id, count(*)::int AS member_count
       FROM workspace_member
       GROUP BY workspace_id
     ) mc ON mc.workspace_id = w.id
     WHERE m.user_id = $1 AND w.owner_id <> $1 AND w.archived_at IS NOT NULL
     ORDER BY w.archived_at DESC
     LIMIT 100`,
    [userId]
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

// Permanently deletes a workspace and all cascading database records
// (members, invitations, board, deletions, join requests, blocks, view-only rules,
// chat messages, chat reads, board images) inside a PostgreSQL transaction,
// capturing member IDs before deletion so callers can disconnect LiveKit only
// after the commit succeeds. Only the owner can delete it (enforced in SQL).
export async function deleteWorkspaceReturningMembers(
  workspaceId: string,
  ownerId: string
): Promise<{ deleted: boolean; memberIds: string[] }> {
  const client = await pool.connect();
  let deleted = false;
  let memberIds: string[] = [];
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      "SELECT 1 FROM workspace WHERE id = $1 AND owner_id = $2 FOR UPDATE",
      [workspaceId, ownerId]
    );
    if (locked.rowCount !== 1) {
      await client.query("ROLLBACK");
      return { deleted: false, memberIds: [] };
    }
    const members = await client.query<{ user_id: string }>(
      "SELECT user_id FROM workspace_member WHERE workspace_id = $1",
      [workspaceId]
    );
    memberIds = members.rows.map((r) => r.user_id);

    const { rowCount } = await client.query(
      "DELETE FROM workspace WHERE id = $1 AND owner_id = $2 RETURNING id",
      [workspaceId, ownerId]
    );
    deleted = rowCount === 1;
    await client.query(deleted ? "COMMIT" : "ROLLBACK");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  // Only remove physical files after the database transaction commits.
  if (deleted) {
    await deleteRoomImages(workspaceId);
  }
  return { deleted, memberIds };
}

export async function deleteWorkspace(
  workspaceId: string,
  ownerId: string
): Promise<boolean> {
  const { deleted } = await deleteWorkspaceReturningMembers(workspaceId, ownerId);
  return deleted;
}

// Fetches workspace owner & name for permission checks on both active and archived rooms.
export async function getWorkspaceOwnerAndName(
  workspaceId: string
): Promise<{ ownerId: string; name: string; archivedAt: Date | null } | null> {
  const { rows } = await pool.query(
    `SELECT owner_id AS "ownerId", name, archived_at AS "archivedAt"
     FROM workspace
     WHERE id = $1`,
    [workspaceId]
  );
  return rows[0] ?? null;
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

export type LeaveWorkspaceResult = "left" | "owner" | "not_member";

// Lets a non-owner member leave an active workspace voluntarily.
// Unlike deleteWorkspace, this never deletes the workspace, board, messages,
// files, or other members. Unlike removeMember, this never revokes invite
// links and never blocks the user, so they can rejoin later via valid invite.
export async function leaveWorkspace(
  workspaceId: string,
  userId: string
): Promise<LeaveWorkspaceResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT m.role, w.owner_id AS "ownerId", w.archived_at AS "archivedAt"
       FROM workspace w
       LEFT JOIN workspace_member m
         ON m.workspace_id = w.id AND m.user_id = $2
       WHERE w.id = $1`,
      [workspaceId, userId]
    );

    const row = rows[0];
    if (!row || row.archivedAt !== null) {
      await client.query("ROLLBACK");
      return "not_member";
    }

    if (row.ownerId === userId || row.role === "owner") {
      await client.query("ROLLBACK");
      return "owner";
    }

    if (!row.role) {
      await client.query("ROLLBACK");
      return "not_member";
    }

    const { rowCount } = await client.query(
      `DELETE FROM workspace_member
       WHERE workspace_id = $1 AND user_id = $2 AND role = 'member'`,
      [workspaceId, userId]
    );

    await client.query(rowCount === 1 ? "COMMIT" : "ROLLBACK");
    return rowCount === 1 ? "left" : "not_member";
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
