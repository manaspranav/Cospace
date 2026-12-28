import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { listBoardDeletions } from "@/backend/repositories/board-deletions";
import { getWorkspaceRole } from "@/backend/services/invitations";

// What has been removed from the board, newest first. Members only.
export async function GET(_request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Please log in." }, { status: 401 });
  const { roomId } = await params;
  if (!/^[a-f0-9]{12}$/.test(roomId) || (await getWorkspaceRole(roomId, session.user.id)) === null) {
    return Response.json({ error: "Room not found." }, { status: 404 });
  }
  const deleted = await listBoardDeletions(roomId, 100);
  return Response.json({ deleted }, { headers: { "Cache-Control": "no-store" } });
}
