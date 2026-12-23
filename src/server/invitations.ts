// The user's role in an active workspace, or null if they are not a member
// or the workspace is archived.
export async function getWorkspaceRole(
  workspaceId: string,
  userId: string
): Promise<string | null> {
  const { rows } = await pool.query(
    `SELECT m.role
     FROM workspace_member m
     JOIN workspace w ON w.id = m.workspace_id
     WHERE m.workspace_id = $1 AND m.user_id = $2 AND w.archived_at IS NULL`,
    [workspaceId, userId]
  );
  return rows[0]?.role ?? null;
}