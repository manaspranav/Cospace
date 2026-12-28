import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/backend/security/request";
import { answerJoinRequest, listJoinRequests } from "@/backend/services/access";
import { getWorkspaceRole } from "@/backend/services/invitations";

type Context = { params: Promise<{ roomId: string }> };

const bodySchema = z.strictObject({ userId: z.string().min(1).max(100), admit: z.boolean() });
const fail = (status: number, error: string) => Response.json({ error }, { status });

// Returns the room ID for its owner, otherwise the refusal.
async function ownedRoom({ params }: Context): Promise<string | Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return fail(401, "Please log in.");
  const { roomId } = await params;
  if (!/^[a-f0-9]{12}$/.test(roomId)) return fail(404, "Room not found.");
  const role = await getWorkspaceRole(roomId, session.user.id);
  if (role === null) return fail(404, "Room not found.");
  return role === "owner" ? roomId : fail(403, "Only the room owner can admit people.");
}

export async function GET(_request: Request, context: Context) {
  const roomId = await ownedRoom(context);
  if (roomId instanceof Response) return roomId;
  return Response.json({ requests: await listJoinRequests(roomId) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, context: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;
  const roomId = await ownedRoom(context);
  if (roomId instanceof Response) return roomId;

  const session = await auth.api.getSession({ headers: await headers() });
  if (session) {
    const limited = await rateLimit(`join-req|${roomId}|${session.user.id}`, RATE_LIMITS.joinRequestDecision);
    if (limited) return limited;
  }

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) return fail(400, "Invalid request.");

  const done = await answerJoinRequest(roomId, parsed.data.userId, parsed.data.admit);
  return done ? new Response(null, { status: 204 }) : fail(404, "That request is no longer waiting.");
}
