import { pool } from "@/backend/db/pool";

const WINDOW_MS = 60_000;

// Centralized per-minute write-route limits. Chosen from actual frontend
// frequencies (autosave: 500 ms debounce, presence: 3 s, meeting keep-alive:
// 4 s, chat unread receipt: up to every 3 s) with headroom for multiple tabs.
export const RATE_LIMITS = {
  createRoom: 10,
  acceptInvite: 10,
  createInvite: 10,
  revokeInvite: 20,
  chatMessage: 30,
  chatFile: 10,
  chatRead: 60,
  uploadImage: 20,
  meetingToken: 20,
  meetingKeepAlive: 60,
  meetingReply: 20,
  meetingRules: 30,
  boardSave: 120,
  boardBackground: 30,
  presencePing: 60,
  presenceReaction: 30,
  joinRequestDecision: 30,
  roomRename: 15,
  roomDelete: 10,
  roomAccess: 30,
  roomArchive: 15,
  roomRestore: 15,
  memberRemove: 20,
  roomLeave: 15,
} as const;

// Allows `max` calls per minute for each key. Returns null if the call may go
// ahead, or a ready-made 429 ("too many requests") response if it may not.
//
// Counts share Better Auth's "rateLimit" table. Better Auth deletes rows there
// once they are a minute old, so do not make this window longer than a minute.
export async function rateLimit(key: string, max: number): Promise<Response | null> {
  const now = Date.now();

  // One statement, so two requests arriving together are both counted.
  const { rows } = await pool.query(
    `INSERT INTO "rateLimit" AS r (id, key, count, "lastRequest")
     VALUES (gen_random_uuid()::text, $1, 1, $2::bigint)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN r."lastRequest" <= $2::bigint - $3::bigint THEN 1
                    ELSE r.count + 1 END,
       "lastRequest" = CASE WHEN r."lastRequest" <= $2::bigint - $3::bigint THEN $2::bigint
                            ELSE r."lastRequest" END
     RETURNING count, "lastRequest"`,
    [`api|${key}`, now, WINDOW_MS]
  );

  if (rows[0].count <= max) return null;

  const seconds = Math.max(1, Math.ceil((Number(rows[0].lastRequest) + WINDOW_MS - now) / 1000));
  return Response.json(
    { error: "Too many requests. Please wait a moment and try again." },
    { status: 429, headers: { "Retry-After": String(seconds) } }
  );
}