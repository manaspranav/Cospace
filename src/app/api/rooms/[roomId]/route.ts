import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/backend/security/request";
import { createRoomSchema } from "@/shared/validation/rooms";
import { getWorkspaceRole } from "@/backend/services/invitations";
import { disconnectUsersFromMeeting } from "@/backend/services/meeting";
import {
  deleteWorkspaceReturningMembers,
  getWorkspaceOwnerAndName,
  renameWorkspace,
} from "@/backend/services/workspaces";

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

    const limited = await rateLimit(`room-rename|${roomId}|${session.user.id}`, RATE_LIMITS.roomRename);
    if (limited) return limited;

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

// Permanently deletes a workspace (active or archived). Owner-only.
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
  const notFound = () =>
    Response.json(
      {
        error:
          "Room not found. This workspace may have been deleted or the invitation is no longer valid.",
      },
      { status: 404 }
    );
  if (!/^[a-f0-9]{12}$/.test(roomId)) return notFound();

  try {
    const workspace = await getWorkspaceOwnerAndName(roomId);
    if (!workspace) return notFound();

    // Non-owner members get 403 on active rooms; outsiders get 404.
    if (workspace.ownerId !== session.user.id) {
      if (workspace.archivedAt === null) {
        const role = await getWorkspaceRole(roomId, session.user.id);
        if (role === "member") {
          return Response.json(
            { error: "Only the workspace owner can delete it." },
            { status: 403 }
          );
        }
      }
      return notFound();
    }

    const limited = await rateLimit(`room-delete|${roomId}|${session.user.id}`, RATE_LIMITS.roomDelete);
    if (limited) return limited;

    // Require exact confirmation name when a JSON body is supplied (or always from UI).
    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const confirmName =
      typeof (body.data as { confirmName?: unknown })?.confirmName === "string"
        ? (body.data as { confirmName: string }).confirmName.trim()
        : "";
    if (confirmName !== workspace.name.trim()) {
      return Response.json(
        { error: "Confirmation name does not match this workspace." },
        { status: 400 }
      );
    }

    // Commit database deletion first (capturing member IDs inside the same
    // transaction), then disconnect LiveKit participants so a failed delete
    // never kicks active users out of an existing room.
    const { deleted, memberIds } = await deleteWorkspaceReturningMembers(
      roomId,
      session.user.id
    );
    if (!deleted) return notFound();

    const sync = await disconnectUsersFromMeeting(roomId, memberIds);
    if (!sync.ok) {
      return Response.json(
        {
          warning:
            "This workspace was permanently deleted, but we could not disconnect everyone from the active meeting right now.",
          meetingDisconnectFailed: true,
        },
        { status: 200 }
      );
    }

    return new Response(null, { status: 204 });
  } catch (error) {
    const pgError = error as {
      code?: string;
      constraint?: string;
      table?: string;
      detail?: string;
      message?: string;
    };
    console.error("[rooms] delete failed for room", roomId, {
      code: pgError?.code,
      table: pgError?.table,
      constraint: pgError?.constraint,
      detail: pgError?.detail,
      message: pgError?.message ?? String(error),
    });

    if (pgError?.code === "23503") {
      return Response.json(
        {
          error:
            "Could not delete this workspace because related records could not be removed.",
        },
        { status: 500 }
      );
    }

    return Response.json(
      { error: "Could not delete the workspace. Please try again." },
      { status: 500 }
    );
  }
}
