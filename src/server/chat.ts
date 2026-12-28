import { pool } from "@/lib/db";

// One conversation for now; the column lets more be added later.
const GENERAL = "general";

// Every function here assumes the caller has already checked membership.
export async function loadChat(roomId: string, userId: string) {
  const { rows: messages } = await pool.query(
    `SELECT * FROM (
       SELECT c.id::int AS id, c.sender_id AS "senderId", COALESCE(u.name, 'Former member') AS name, c.body, c.created_at AS at
       FROM chat_message c LEFT JOIN "user" u ON u.id = c.sender_id
       WHERE c.workspace_id = $1 AND c.conversation = $2 ORDER BY c.id DESC LIMIT 100
     ) latest ORDER BY id`,
    [roomId, GENERAL]
  );
  const { rows } = await pool.query(
    `SELECT count(*)::int AS unread FROM chat_message
     WHERE workspace_id = $1 AND conversation = $3 AND sender_id <> $2
       AND id > COALESCE((SELECT last_read_id FROM chat_read WHERE workspace_id = $1 AND user_id = $2 AND conversation = $3), 0)`,
    [roomId, userId, GENERAL]
  );
  return { messages, unread: rows[0].unread as number };
}

export async function sendMessage(roomId: string, userId: string, body: string) {
  await pool.query("INSERT INTO chat_message (workspace_id, sender_id, body) VALUES ($1, $2, $3)", [roomId, userId, body]);
}

// The marker only ever moves forward.
export async function markRead(roomId: string, userId: string, lastId: number) {
  await pool.query(
    `INSERT INTO chat_read AS r (workspace_id, user_id, conversation, last_read_id) VALUES ($1, $2, $3, $4)
     ON CONFLICT (workspace_id, user_id, conversation) DO UPDATE SET last_read_id = GREATEST(r.last_read_id, $4)`,
    [roomId, userId, GENERAL, lastId]
  );
}
