import { pool } from "@/backend/db/pool";

// Who may edit a room's board, and who is blocked from it.

// False for view-only members, strangers and archived rooms.
export async function canEditBoard(workspaceId: string, userId: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM workspace_member m
     JOIN workspace w ON w.id = m.workspace_id
     WHERE m.workspace_id = $1 AND m.user_id = $2 AND w.archived_at IS NULL
       AND (m.role = 'owner' OR m.can_edit)`,
    [workspaceId, userId]
  );
  return rows.length > 0;
}

// The functions below assume the caller has already checked ownership.

export async function getAccessList(workspaceId: string) {
  const viewers = await pool.query(
    "SELECT user_id FROM workspace_member WHERE workspace_id = $1 AND role <> 'owner' AND NOT can_edit",
    [workspaceId]
  );
  const blocked = await pool.query(
    `SELECT u.id AS "userId", u.name FROM workspace_block b
     JOIN "user" u ON u.id = b.user_id
     WHERE b.workspace_id = $1 ORDER BY u.name`,
    [workspaceId]
  );
  return {
    viewOnly: viewers.rows.map((row) => row.user_id as string),
    blocked: blocked.rows as { userId: string; name: string }[],
  };
}

export async function setMemberCanEdit(
  workspaceId: string,
  userId: string,
  canEdit: boolean
): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Lock parent workspace row in consistent order across all access mutators.
    const lock = await client.query("SELECT 1 FROM workspace WHERE id = $1 FOR UPDATE", [
      workspaceId,
    ]);
    if (lock.rowCount === 0) {
      await client.query("ROLLBACK");
      return false;
    }
    const { rowCount } = await client.query(
      `UPDATE workspace_member SET can_edit = $3
       WHERE workspace_id = $1 AND user_id = $2 AND role <> 'owner'`,
      [workspaceId, userId, canEdit]
    );
    if (rowCount === 1) {
      if (canEdit) {
        await client.query(
          "DELETE FROM workspace_view_only WHERE workspace_id = $1 AND user_id = $2",
          [workspaceId, userId]
        );
      } else {
        await client.query(
          `INSERT INTO workspace_view_only (workspace_id, user_id)
           VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [workspaceId, userId]
        );
      }
      await client.query("COMMIT");
      return true;
    }
    await client.query("ROLLBACK");
    return false;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// Changes all current members, and what future members get.
// Switching everyone to can-edit clears individual view-only restrictions
// (matching the confirmation dialog); switching everyone to view-only keeps
// existing per-member restrictions intact.
export async function setEveryoneCanEdit(workspaceId: string, canEdit: boolean): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Lock parent workspace row first to serialize against answerJoinRequest / setMemberCanEdit.
    const lock = await client.query("SELECT 1 FROM workspace WHERE id = $1 FOR UPDATE", [
      workspaceId,
    ]);
    if (lock.rowCount === 0) {
      await client.query("ROLLBACK");
      return;
    }
    await client.query("UPDATE workspace SET new_members_can_edit = $2 WHERE id = $1", [
      workspaceId,
      canEdit,
    ]);
    await client.query(
      "UPDATE workspace_member SET can_edit = $2 WHERE workspace_id = $1 AND role <> 'owner'",
      [workspaceId, canEdit]
    );
    if (canEdit) {
      await client.query("DELETE FROM workspace_view_only WHERE workspace_id = $1", [workspaceId]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// Removes a member and stops them rejoining. Returns false if they are not a member.
export async function blockMember(workspaceId: string, userId: string): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Waits for any join in progress to finish, and holds back new ones.
    await client.query("SELECT 1 FROM invitation WHERE workspace_id = $1 FOR UPDATE", [workspaceId]);
    const { rowCount } = await client.query(
      "DELETE FROM workspace_member WHERE workspace_id = $1 AND user_id = $2 AND role <> 'owner'",
      [workspaceId, userId]
    );
    if (rowCount) {
      await client.query(
        "INSERT INTO workspace_block (workspace_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [workspaceId, userId]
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

// Unblocking does not add them back: they need an invite link again.
export async function unblockUser(workspaceId: string, userId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    "DELETE FROM workspace_block WHERE workspace_id = $1 AND user_id = $2",
    [workspaceId, userId]
  );
  return rowCount === 1;
}

// Extra details for the owner's Share panel. The caller must already have checked ownership.
export async function getSharingDetails(workspaceId: string) {
  const room = await pool.query(
    `SELECT new_members_can_edit AS "newMembersCanEdit" FROM workspace WHERE id = $1`,
    [workspaceId]
  );
  const emails = await pool.query(
    `SELECT u.id, u.email FROM workspace_member m JOIN "user" u ON u.id = m.user_id
     WHERE m.workspace_id = $1`,
    [workspaceId]
  );
  return {
    newMembersCanEdit: room.rows[0]?.newMembersCanEdit !== false,
    emails: Object.fromEntries(emails.rows.map((r) => [r.id, r.email])) as Record<string, string>,
  };
}

// The waiting room. Owner-only functions assume ownership was already checked.
export async function listJoinRequests(workspaceId: string) {
  const { rows } = await pool.query(
    `SELECT u.id AS "userId", u.name, u.email FROM join_request r
     JOIN "user" u ON u.id = r.user_id
     WHERE r.workspace_id = $1 ORDER BY r.created_at`,
    [workspaceId]
  );
  return rows as { userId: string; name: string; email: string }[];
}

// Admits or denies someone. Admitting locks the workspace row so concurrent
// setEveryoneCanEdit / setMemberCanEdit changes cannot admit with stale rights.
export async function answerJoinRequest(workspaceId: string, userId: string, admit: boolean) {
  if (!admit) {
    const { rowCount } = await pool.query(
      "DELETE FROM join_request WHERE workspace_id = $1 AND user_id = $2",
      [workspaceId, userId]
    );
    return rowCount === 1;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const lock = await client.query("SELECT 1 FROM workspace WHERE id = $1 FOR UPDATE", [
      workspaceId,
    ]);
    if (lock.rowCount === 0) {
      await client.query("ROLLBACK");
      return false;
    }
    const { rowCount } = await client.query(
      `WITH r AS (DELETE FROM join_request WHERE workspace_id = $1 AND user_id = $2 RETURNING *)
       INSERT INTO workspace_member (workspace_id, user_id, role, can_edit)
       SELECT r.workspace_id, r.user_id, 'member',
              w.new_members_can_edit AND NOT EXISTS (
                SELECT 1 FROM workspace_view_only v
                WHERE v.workspace_id = r.workspace_id AND v.user_id = r.user_id
              )
       FROM r JOIN workspace w ON w.id = r.workspace_id
       ON CONFLICT DO NOTHING`,
      [workspaceId, userId]
    );
    await client.query(rowCount === 1 ? "COMMIT" : "ROLLBACK");
    return rowCount === 1;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// What the person waiting is told. It only ever describes their own request.
export async function getJoinStatus(workspaceId: string, userId: string) {
  const { rows } = await pool.query(
    `SELECT CASE
       WHEN EXISTS (SELECT 1 FROM workspace_member WHERE workspace_id = $1 AND user_id = $2) THEN 'member'
       WHEN EXISTS (SELECT 1 FROM join_request WHERE workspace_id = $1 AND user_id = $2) THEN 'waiting'
       ELSE 'none' END AS status`,
    [workspaceId, userId]
  );
  return rows[0].status as "member" | "waiting" | "none";
}
