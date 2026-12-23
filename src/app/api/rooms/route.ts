import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { createRoomSchema } from "@/lib/validation/rooms";
import { rateLimit } from "@/lib/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/lib/security/request";

export async function POST(request: Request) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json(
      { error: "Please log in to create a room." },
      { status: 401 }
    );
  }

  const limited = await rateLimit(`create-room|${session.user.id}`, 10);
  if (limited) return limited;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createRoomSchema.safeParse(body.data);

  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  }

  const { roomName, visibility } = parsed.data;

  const roomId = randomBytes(6).toString("hex");
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO workspace (id, name, visibility, owner_id) VALUES ($1, $2, $3, $4)",
      [roomId, roomName, visibility, session.user.id]
    );
    await client.query(
      "INSERT INTO workspace_member (workspace_id, user_id, role) VALUES ($1, $2, 'owner')",
      [roomId, session.user.id]
    );
    await client.query("COMMIT");
  } catch (error) {
    console.error("[rooms] create failed for user", session.user.id, error);
    await client.query("ROLLBACK").catch(() => {});
    return Response.json({ error: "Could not create the room." }, { status: 500 });
  } finally {
    client.release();
  }

  return Response.json({ roomId });
}