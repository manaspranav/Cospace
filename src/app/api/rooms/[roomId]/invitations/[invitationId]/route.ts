import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import { getWorkspaceRole, revokeInvitation } from "@/backend/services/invitations";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ roomId: string; invitationId: string }> }
) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json({ error: "Please log in." }, { status: 401 });
  }

  const { roomId, invitationId } = await params;
  const notFound = () => Response.json({ error: "Not found." }, { status: 404 });

  if (!/^[a-f0-9]{12}$/.test(roomId)) return notFound();
  if (!z.uuid().safeParse(invitationId).success) return notFound();

  try {
    const role = await getWorkspaceRole(roomId, session.user.id);

    // Outsiders get the same answer as for a room that does not exist.
    if (role === null) return notFound();

    if (role !== "owner") {
      return Response.json(
        { error: "Only the room owner can revoke invite links." },
        { status: 403 }
      );
    }

    const limited = await rateLimit(`invite-revoke|${roomId}|${session.user.id}`, RATE_LIMITS.revokeInvite);
    if (limited) return limited;

    if (!(await revokeInvitation(roomId, invitationId))) return notFound();

    // 204: it worked, and there is nothing to send back.
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[invitations] revoke failed for room", roomId, error);
    return Response.json(
      { error: "Could not revoke the invite link." },
      { status: 500 }
    );
  }
}
