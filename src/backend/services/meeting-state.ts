import { pool } from "@/backend/db/pool";

// A meeting is running while someone in it has checked in recently.
const ACTIVE = "COALESCE(w.meeting_seen_at > now() - interval '45 seconds', false)";
const MAY_START = "(m.role = 'owner' OR w.meeting_start = 'everyone' OR (w.meeting_start = 'selected' AND m.can_start_meeting))";
const MEMBER = "m.workspace_id = w.id AND w.id = $1 AND m.user_id = $2 AND w.archived_at IS NULL";
const JOINED_CURRENT = "m.meeting_reply = 'joined' AND m.meeting_reply_at >= w.meeting_started_at";

// Joins the running meeting, or starts one if allowed. One statement, so two
// people clicking together end up in the same meeting.
export async function enterMeeting(roomId: string, userId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE workspace w SET
       meeting_started_at = CASE WHEN ${ACTIVE} THEN w.meeting_started_at ELSE now() END,
       meeting_started_by = CASE WHEN ${ACTIVE} THEN w.meeting_started_by ELSE $2 END,
       meeting_seen_at = now()
     FROM workspace_member m WHERE ${MEMBER} AND (${ACTIVE} OR ${MAY_START})`,
    [roomId, userId]
  );
  return rowCount === 1;
}

// Keeps a running meeting alive. Only a member who joined the current active
// meeting may refresh it; it can never start or revive one.
export async function keepMeeting(roomId: string, userId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE workspace w SET meeting_seen_at = now()
     FROM workspace_member m
     WHERE ${MEMBER} AND ${ACTIVE} AND ${JOINED_CURRENT}`,
    [roomId, userId]
  );
  return rowCount === 1;
}

export async function getMeeting(roomId: string, userId: string) {
  const { rows } = await pool.query(
    `SELECT ${ACTIVE} AS active, ${MAY_START} AS "canStart", w.meeting_started_at AS "startedAt",
            u.name AS "startedBy",
            COALESCE(m.meeting_reply = 'declined' AND m.meeting_reply_at >= w.meeting_started_at, false) AS declined, w.meeting_start AS policy, m.role
     FROM workspace w JOIN workspace_member m ON ${MEMBER}
     LEFT JOIN "user" u ON u.id = w.meeting_started_by`,
    [roomId, userId]
  );
  return rows[0] ?? null;
}

// The two functions below assume the caller has already checked ownership.
export async function listStarters(roomId: string) {
  const { rows } = await pool.query(
    `SELECT u.id AS "userId", u.name, m.can_start_meeting AS allowed FROM workspace_member m
     JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = $1 AND m.role <> 'owner' ORDER BY u.name`,
    [roomId]
  );
  return rows;
}

export async function setMeetingRule(roomId: string, rule: { policy: string } | { userId: string; allowed: boolean }) {
  if ("policy" in rule) await pool.query("UPDATE workspace SET meeting_start = $2 WHERE id = $1", [roomId, rule.policy]);
  else
    await pool.query(
      "UPDATE workspace_member SET can_start_meeting = $3 WHERE workspace_id = $1 AND user_id = $2",
      [roomId, rule.userId, rule.allowed]
    );
}

// Each person's answer to the current meeting.
export async function replyToMeeting(roomId: string, userId: string, reply: "joined" | "declined") {
  await pool.query(
    `UPDATE workspace_member SET meeting_reply = $3, meeting_reply_at = now(),
            in_call_at = CASE WHEN $3 = 'joined' THEN now() END
     WHERE workspace_id = $1 AND user_id = $2`,
    [roomId, userId, reply]
  );
}

export async function markInCall(roomId: string, userId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE workspace_member m SET in_call_at = now()
     FROM workspace w
     WHERE ${MEMBER} AND ${ACTIVE} AND ${JOINED_CURRENT}`,
    [roomId, userId]
  );
  return rowCount === 1;
}

// Clears the caller's joined status so their heartbeats can no longer extend
// the meeting, without marking them as declined. Keeping meeting_reply_at lets
// attendance show "left" rather than "waiting".
export async function leaveMeeting(roomId: string, userId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE workspace_member
     SET meeting_reply = NULL, in_call_at = NULL
     WHERE workspace_id = $1 AND user_id = $2 AND meeting_reply = 'joined'`,
    [roomId, userId]
  );
  return rowCount === 1;
}

export type Attendance = { userId: string; name: string; status: "in" | "left" | "declined" | "waiting" };

// Answers count only if given since this meeting started.
export async function listAttendance(roomId: string): Promise<Attendance[]> {
  const { rows } = await pool.query(
    `SELECT u.id AS "userId", u.name,
       CASE WHEN m.meeting_reply_at >= w.meeting_started_at AND m.meeting_reply = 'declined' THEN 'declined'
            WHEN m.meeting_reply_at >= w.meeting_started_at AND m.in_call_at > now() - interval '15 seconds' THEN 'in'
            WHEN m.meeting_reply_at >= w.meeting_started_at THEN 'left'
            ELSE 'waiting' END AS status
     FROM workspace_member m JOIN workspace w ON w.id = m.workspace_id JOIN "user" u ON u.id = m.user_id
     WHERE w.id = $1 ORDER BY u.name`,
    [roomId]
  );
  return rows;
}
