import { pool } from "@/backend/db/pool";

const WINDOW_MS = 60_000;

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