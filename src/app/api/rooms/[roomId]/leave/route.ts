import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import { disconnectFromMeeting } from "@/backend/services/meeting";
import { leaveWorkspace } from "@/backend/services/workspaces";

// Lets the currently authenticated member leave a shared workspace voluntarily.
// Never deletes workspace content, never blocks the user, and never revokes invite links.
export async function DELETE(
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
  if (!/^[a-f0-9]{12}$/.test(roomId)) {
    return Response.json({ error: "Room not found." }, { status: 404 });
  }

  try {
    const limited = await rateLimit(`room-leave|${roomId}|${session.user.id}`, RATE_LIMITS.roomLeave);
    if (limited) return limited;

    const result = await leaveWorkspace(roomId, session.user.id);

    if (result === "owner") {
      return Response.json(
        {
          error:
            "Workspace owners cannot leave their own workspace. Ownership transfer is not currently available — please permanently delete the workspace instead if you no longer need it.",
        },
        { status: 403 }
      );
    }

    if (result === "not_member") {
      return Response.json({ error: "Room not found." }, { status: 404 });
    }

    // Disconnect from any active LiveKit call so collaboration updates stop immediately.
    const sync = await disconnectFromMeeting(roomId, session.user.id);
    if (!sync.ok) {
      return Response.json(
        {
          warning:
            "You left this workspace, but we could not disconnect you from the active meeting right now.",
          meetingDisconnectFailed: true,
        },
        { status: 200 }
      );
    }

    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[leave] failed for room", roomId, error);
    return Response.json(
      { error: "Could not leave the workspace. Please try again." },
      { status: 500 }
    );
  }
}
