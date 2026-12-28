import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { getAppUrl } from "@/backend/config/env";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import { createInvitation, getWorkspaceRole } from "@/backend/services/invitations";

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
  const notFound = () =>
    Response.json({ error: "Room not found." }, { status: 404 });

  if (!/^[a-f0-9]{12}$/.test(roomId)) return notFound();

  try {
    const role = await getWorkspaceRole(roomId, session.user.id);

    // Outsiders get the same answer as for a room that does not exist.
    if (role === null) return notFound();

    if (role !== "owner") {
      return Response.json(
        { error: "Only the room owner can create invite links." },
        { status: 403 }
      );
    }

    const limited = await rateLimit(`create-invite|${session.user.id}`, RATE_LIMITS.createInvite);
    if (limited) return limited;

    const invitation = await createInvitation(roomId, session.user.id);
    const appUrl = getAppUrl();

    return Response.json(
      {
        id: invitation.id,
        inviteUrl: new URL(`/invite/${invitation.token}`, appUrl).toString(),
        expiresAt: invitation.expiresAt,
        maxUses: invitation.maxUses,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[invitations] create failed for room", roomId, error);
    return Response.json(
      { error: "Could not create the invite link." },
      { status: 500 }
    );
  }
}