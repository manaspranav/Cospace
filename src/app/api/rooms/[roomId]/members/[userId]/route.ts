import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import { getWorkspaceRole } from "@/backend/services/invitations";
import { disconnectFromMeeting } from "@/backend/services/meeting";
import { removeMember } from "@/backend/services/workspaces";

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

    const limited = await rateLimit(`member-remove|${roomId}|${session.user.id}`, RATE_LIMITS.memberRemove);
    if (limited) return limited;

    if (!(await removeMember(roomId, userId))) return notFound();
    const sync = await disconnectFromMeeting(roomId, userId);
    if (!sync.ok) {
      return Response.json(
        {
          warning:
            "The member was removed, but we could not disconnect them from the active meeting right now.",
          meetingDisconnectFailed: true,
        },
        { status: 200 }
      );
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[members] remove failed for room", roomId, error);
    return Response.json({ error: "Could not remove the member." }, { status: 500 });
  }
}