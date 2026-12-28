import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import { getWorkspaceRole } from "@/backend/services/invitations";
import { endMeeting } from "@/backend/services/meeting";
import { setWorkspaceArchived } from "@/backend/services/workspaces";

type Context = { params: Promise<{ roomId: string }> };

const notFound = () => Response.json({ error: "Room not found." }, { status: 404 });

async function change(request: Request, { params }: Context, archived: boolean) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json({ error: "Please log in." }, { status: 401 });
  }

  const { roomId } = await params;
  if (!/^[a-f0-9]{12}$/.test(roomId)) return notFound();

  try {
    // Members who aren't the owner get a clear answer while the room is active.
    if (archived && (await getWorkspaceRole(roomId, session.user.id)) === "member") {
      return Response.json({ error: "Only the room owner can archive it." }, { status: 403 });
    }

    const limited = await rateLimit(
      `${archived ? "room-archive" : "room-restore"}|${roomId}|${session.user.id}`,
      archived ? RATE_LIMITS.roomArchive : RATE_LIMITS.roomRestore
    );
    if (limited) return limited;

    // The database only changes the room if this user owns it.
    if (!(await setWorkspaceArchived(roomId, session.user.id, archived))) return notFound();
    if (archived) {
      const sync = await endMeeting(roomId);
      if (!sync.ok) {
        return Response.json(
          {
            warning:
              "This workspace was archived, but we could not disconnect everyone from the active meeting right now.",
            meetingDisconnectFailed: true,
          },
          { status: 200 }
        );
      }
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[rooms] archive change failed for room", roomId, error);
    return Response.json({ error: "Could not update the room." }, { status: 500 });
  }
}

// POST archives the room, DELETE restores it.
export async function POST(request: Request, context: Context) {
  return change(request, context, true);
}

export async function DELETE(request: Request, context: Context) {
  return change(request, context, false);
}