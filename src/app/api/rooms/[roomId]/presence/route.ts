import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { rejectUntrustedOrigin } from "@/lib/security/request";
import { getWorkspaceRole } from "@/server/invitations";

// Records "I'm here" and returns everyone seen in the last 15 seconds.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json({ error: "Please log in." }, { status: 401 });
  }

  const { roomId } = await params;
  const notFound = () => Response.json({ error: "Room not found." }, { status: 404 });
  if (!/^[a-f0-9]{12}$/.test(roomId)) return notFound();

  try {
    if ((await getWorkspaceRole(roomId, session.user.id)) === null) return notFound();

    await pool.query(
      "UPDATE workspace_member SET last_seen_at = now() WHERE workspace_id = $1 AND user_id = $2",
      [roomId, session.user.id]
    );
    const { rows } = await pool.query(
      `SELECT u.id AS "userId", u.name
       FROM workspace_member m
       JOIN "user" u ON u.id = m.user_id
       WHERE m.workspace_id = $1 AND m.last_seen_at > now() - interval '15 seconds'
       ORDER BY u.name`,
      [roomId]
    );
    return Response.json({ online: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[presence] failed for room", roomId, error);
    return Response.json({ error: "Could not check who is online." }, { status: 500 });
  }
}
