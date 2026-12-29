import { pool } from "@/backend/db/pool";

// Updates the caller's last_seen_at timestamp and lists active members from the last 15 seconds.
export async function recordPresenceAndListOnline(roomId: string, userId: string) {
  await pool.query(
    "UPDATE workspace_member SET last_seen_at = now() WHERE workspace_id = $1 AND user_id = $2",
    [roomId, userId]
  );
  const { rows } = await pool.query(
    `SELECT u.id AS "userId", u.name, m.role,
            CASE WHEN m.reacted_at > now() - interval '8 seconds' THEN m.reaction END AS reaction,
            m.reacted_at AS "reactedAt"
     FROM workspace_member m
     JOIN "user" u ON u.id = m.user_id
     WHERE m.workspace_id = $1 AND m.last_seen_at > now() - interval '15 seconds'
     ORDER BY (m.role = 'owner') DESC, u.name`,
    [roomId]
  );
  return rows;
}

// Saves a short-lived emoji reaction for a member in a workspace.
export async function setMemberReaction(roomId: string, userId: string, reaction: string) {
  await pool.query(
    `UPDATE workspace_member SET reaction = $3, reacted_at = now()
     WHERE workspace_id = $1 AND user_id = $2`,
    [roomId, userId, reaction]
  );
}
