import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { getAppUrl } from "@/backend/config/env";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import {
  createInvitation,
  getWorkspaceRole,
  listInvitations,
} from "@/backend/services/invitations";

type Context = { params: Promise<{ roomId: string }> };

// Shared auth + room-format + ownership check for listing and creating invitations.
async function ownedRoom(
  { params }: Context,
  forbiddenMessage: string
): Promise<{ roomId: string; userId: string } | Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json({ error: "Please log in." }, { status: 401 });
  }

  const { roomId } = await params;
  const notFound = () =>
    Response.json({ error: "Room not found." }, { status: 404 });

  if (!/^[a-f0-9]{12}$/.test(roomId)) return notFound();

  const role = await getWorkspaceRole(roomId, session.user.id);
  // Outsiders get the same answer as for a room that does not exist.
  if (role === null) return notFound();

  if (role !== "owner") {
    return Response.json({ error: forbiddenMessage }, { status: 403 });
  }

  return { roomId, userId: session.user.id };
}

export async function GET(_request: Request, context: Context) {
  try {
    const allowed = await ownedRoom(
      context,
      "Only the room owner can view invite links."
    );
    if (allowed instanceof Response) return allowed;

    const invitations = await listInvitations(allowed.roomId);
    return Response.json(
      { invitations },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[invitations] list failed", error);
    return Response.json(
      { error: "Could not load invite links." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  try {
    const allowed = await ownedRoom(
      context,
      "Only the room owner can create invite links."
    );
    if (allowed instanceof Response) return allowed;

    const limited = await rateLimit(`create-invite|${allowed.userId}`, RATE_LIMITS.createInvite);
    if (limited) return limited;

    const invitation = await createInvitation(allowed.roomId, allowed.userId);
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
    console.error("[invitations] create failed", error);
    return Response.json(
      { error: "Could not create the invite link." },
      { status: 500 }
    );
  }
}