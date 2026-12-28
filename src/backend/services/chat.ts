import { pool } from "@/backend/db/pool";

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const GENERAL = "general";

// Both people get the same key, and it is always built here, never by the browser.
export const directKey = (a: string, b: string) => `dm:${[a, b].sort().join(":")}`;

// Every function here assumes the caller has already checked membership.
export async function loadChat(roomId: string, userId: string, conversation = GENERAL) {
  const { rows: messages } = await pool.query(
    `SELECT * FROM (
       SELECT c.id::int AS id, c.sender_id AS "senderId", COALESCE(u.name, 'Former member') AS name, c.body,
              c.created_at AS at, c.file_name AS "fileName", c.file_image AS image
       FROM chat_message c LEFT JOIN "user" u ON u.id = c.sender_id
       WHERE c.workspace_id = $1 AND c.conversation = $2 ORDER BY c.id DESC LIMIT 100
     ) latest ORDER BY id`,
    [roomId, conversation]
  );
  return { messages, unread: (await listChats(roomId, userId)).find((c) => c.key === conversation)?.unread ?? 0 };
}

// The team chat, then one direct chat per other member.
export async function listChats(roomId: string, userId: string) {
  const { rows: people } = await pool.query(
    `SELECT u.id, u.name FROM workspace_member m JOIN "user" u ON u.id = m.user_id
     WHERE m.workspace_id = $1 AND m.user_id <> $2 ORDER BY u.name`,
    [roomId, userId]
  );
  const chats = [
    { key: GENERAL, peer: null as string | null, name: "Team chat" },
    ...people.map((p) => ({ key: directKey(userId, p.id), peer: p.id as string | null, name: p.name as string })),
  ];
  const { rows } = await pool.query(
    `SELECT c.conversation AS key, max(c.id)::int AS "lastId",
       (array_agg(c.body ORDER BY c.id DESC))[1] AS preview,
       (array_agg(c.sender_id ORDER BY c.id DESC))[1] AS "lastSender",
       max(c.created_at) AS at,
       count(*) FILTER (WHERE c.sender_id <> $2 AND c.id > COALESCE(r.last_read_id, 0))::int AS unread
     FROM chat_message c
     LEFT JOIN chat_read r ON r.workspace_id = c.workspace_id AND r.user_id = $2 AND r.conversation = c.conversation
     WHERE c.workspace_id = $1 AND c.conversation = ANY($3) GROUP BY c.conversation`,
    [roomId, userId, chats.map((c) => c.key)]
  );
  return chats.map((chat) => {
    const last = rows.find((r) => r.key === chat.key);
    return { ...chat, lastId: 0, preview: "", lastSender: "", at: null, unread: 0, ...last } as typeof chat & {
      lastId: number; preview: string; lastSender: string; at: string | null; unread: number;
    };
  });
}

export async function sendMessage(
  roomId: string, userId: string, body: string, conversation = GENERAL,
  file?: { name: string; image: boolean; data: Buffer }
) {
  await pool.query(
    `INSERT INTO chat_message (workspace_id, sender_id, body, conversation, file_name, file_image, file_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [roomId, userId, body, conversation, file?.name ?? null, file?.image ?? false, file?.data ?? null]
  );
}

// Only from the team chat or a direct chat this person is part of.
export async function loadFile(roomId: string, userId: string, id: number) {
  const { rows } = await pool.query(
    `SELECT file_name AS name, file_data AS data, conversation FROM chat_message
     WHERE workspace_id = $1 AND id = $2 AND file_data IS NOT NULL`,
    [roomId, id]
  );
  const file = rows[0];
  if (!file) return null;
  const mine = file.conversation === GENERAL || file.conversation.slice(3).split(":").includes(userId);
  return mine ? (file as { name: string; data: Buffer }) : null;
}

// The marker only ever moves forward.
export async function markRead(roomId: string, userId: string, lastId: number, conversation = GENERAL) {
  await pool.query(
    `INSERT INTO chat_read AS r (workspace_id, user_id, conversation, last_read_id) VALUES ($1, $2, $3, $4)
     ON CONFLICT (workspace_id, user_id, conversation) DO UPDATE SET last_read_id = GREATEST(r.last_read_id, $4)`,
    [roomId, userId, conversation, lastId]
  );
}
