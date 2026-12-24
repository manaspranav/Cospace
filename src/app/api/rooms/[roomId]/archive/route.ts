import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { rejectUntrustedOrigin } from "@/lib/security/request";
import { getWorkspaceRole } from "@/server/invitations";
import { endMeeting } from "@/server/meeting";
import { setWorkspaceArchived } from "@/server/workspaces";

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

    // The database only changes the room if this user owns it.
    if (!(await setWorkspaceArchived(roomId, session.user.id, archived))) return notFound();
    if (archived) await endMeeting(roomId);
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