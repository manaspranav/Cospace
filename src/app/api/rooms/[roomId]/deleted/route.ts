import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getWorkspaceRole } from "@/server/invitations";

// What has been removed from the board, newest first. Members only.
export async function GET(_request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Please log in." }, { status: 401 });
  const { roomId } = await params;
  if (!/^[a-f0-9]{12}$/.test(roomId) || (await getWorkspaceRole(roomId, session.user.id)) === null) {
    return Response.json({ error: "Room not found." }, { status: 404 });
  }
  const { rows } = await pool.query(
    `SELECT id, element, deleted_by AS "by", deleted_at AS at FROM board_deletion
     WHERE workspace_id = $1 ORDER BY deleted_at DESC, id DESC LIMIT 100`,
    [roomId]
  );
  return Response.json({ deleted: rows }, { headers: { "Cache-Control": "no-store" } });
}
