import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { rejectUntrustedOrigin } from "@/lib/security/request";
import { getWorkspaceRole } from "@/server/invitations";
import { disconnectFromMeeting } from "@/server/meeting";
import { removeMember } from "@/server/workspaces";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ roomId: string; userId: string }> }
) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json({ error: "Please log in." }, { status: 401 });
  }

  const { roomId, userId } = await params;
  const notFound = () => Response.json({ error: "Not found." }, { status: 404 });
  if (!/^[a-f0-9]{12}$/.test(roomId)) return notFound();

  try {
    const role = await getWorkspaceRole(roomId, session.user.id);
    if (role === null) return notFound();
    if (role !== "owner") {
      return Response.json({ error: "Only the room owner can remove members." }, { status: 403 });
    }

    if (!(await removeMember(roomId, userId))) return notFound();
    await disconnectFromMeeting(roomId, userId);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[members] remove failed for room", roomId, error);
    return Response.json({ error: "Could not remove the member." }, { status: 500 });
  }
}