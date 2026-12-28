import { pool } from "@/backend/db/pool";

// Returns deleted board elements for a workspace, newest first.
export async function listBoardDeletions(roomId: string, limit = 100) {
  const { rows } = await pool.query(
    `SELECT id, element, deleted_by AS "by", deleted_at AS at
     FROM board_deletion
     WHERE workspace_id = $1
     ORDER BY deleted_at DESC, id DESC
     LIMIT $2`,
    [roomId, limit]
  );
  return rows;
}
