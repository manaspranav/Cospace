import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { readJsonBody, rejectUntrustedOrigin } from "@/lib/security/request";
import { createRoomSchema } from "@/lib/validation/rooms";
import { getWorkspaceRole } from "@/server/invitations";
import { renameWorkspace } from "@/server/workspaces";

// Same name rules as when a room is created.
const renameSchema = createRoomSchema.pick({ roomName: true });

export async function PATCH(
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
  const notFound = () => Response.json({ error: "Room not found." }, { status: 404 });
  if (!/^[a-f0-9]{12}$/.test(roomId)) return notFound();

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  try {
    const role = await getWorkspaceRole(roomId, session.user.id);

    // Outsiders get the same answer as for a room that does not exist.
    if (role === null) return notFound();
    if (role !== "owner") {
      return Response.json({ error: "Only the room owner can rename it." }, { status: 403 });
    }

    const parsed = renameSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { roomName } = parsed.data;
    if (!(await renameWorkspace(roomId, roomName))) return notFound();

    return Response.json({ roomName });
  } catch (error) {
    console.error("[rooms] rename failed for room", roomId, error);
    return Response.json({ error: "Could not rename the room." }, { status: 500 });
  }
}