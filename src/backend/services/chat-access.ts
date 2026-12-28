import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import { directKey, GENERAL } from "@/backend/services/chat";
import { getWorkspaceRole } from "@/backend/services/invitations";

export type Context = { params: Promise<{ roomId: string }> };
export const fail = (status: number, error: string) => Response.json({ error }, { status });

// Members only. `?with=<userId>` picks a direct chat with another member.
export async function chatMember(request: Request, { params }: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return fail(401, "Please log in.");
  const { roomId } = await params;
  const userId = session.user.id;
  if (!/^[a-f0-9]{12}$/.test(roomId) || (await getWorkspaceRole(roomId, userId)) === null) {
    return fail(404, "Room not found.");
  }
  const peer = new URL(request.url).searchParams.get("with");
  if (peer && (peer === userId || (await getWorkspaceRole(roomId, peer)) === null)) {
    return fail(404, "That person is not in this room.");
  }
  return { roomId, userId, conversation: peer ? directKey(userId, peer) : GENERAL };
}
