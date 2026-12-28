import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/backend/security/request";
import { blockMember, setEveryoneCanEdit, setMemberCanEdit, unblockUser } from "@/backend/services/access";
import { getWorkspaceRole } from "@/backend/services/invitations";
import { disconnectFromMeeting, setScreenShare } from "@/backend/services/meeting";

const userId = z.string().min(1).max(100);
const bodySchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("everyone"), canEdit: z.boolean() }),
  z.strictObject({ action: z.literal("member"), userId, canEdit: z.boolean() }),
  z.strictObject({ action: z.literal("block"), userId }),
  z.strictObject({ action: z.literal("unblock"), userId }),
]);

const fail = (status: number, error: string) => Response.json({ error }, { status });

// Owner only: edit rights and blocking.
export async function PATCH(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return fail(401, "Please log in.");

    const { roomId } = await params;
    if (!/^[a-f0-9]{12}$/.test(roomId)) return fail(404, "Room not found.");
    const role = await getWorkspaceRole(roomId, session.user.id);
    if (role === null) return fail(404, "Room not found.");
    if (role !== "owner") return fail(403, "Only the room owner can change access.");

    const limited = await rateLimit(`room-access|${roomId}|${session.user.id}`, RATE_LIMITS.roomAccess);
    if (limited) return limited;

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const parsed = bodySchema.safeParse(body.data);
    if (!parsed.success) return fail(400, "Invalid request.");

    const change = parsed.data;
    let found = true;
    if (change.action === "everyone") await setEveryoneCanEdit(roomId, change.canEdit);
    else if (change.action === "member") found = await setMemberCanEdit(roomId, change.userId, change.canEdit);
    else if (change.action === "block") found = await blockMember(roomId, change.userId);
    else found = await unblockUser(roomId, change.userId);

    if (found && change.action === "block") await disconnectFromMeeting(roomId, change.userId);

    if (change.action === "everyone") await setScreenShare(roomId, null, change.canEdit);
    else if (found && change.action === "member") await setScreenShare(roomId, change.userId, change.canEdit);

    return found ? new Response(null, { status: 204 }) : fail(404, "Not found.");
  } catch (error) {
    console.error("[access] change failed", error);
    return fail(500, "Could not change access.");
  }
}
