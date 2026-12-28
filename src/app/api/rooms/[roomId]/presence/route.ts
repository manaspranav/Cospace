import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/backend/auth/auth";
import {
  recordPresenceAndListOnline,
  setMemberReaction,
} from "@/backend/repositories/presence";
import { findEmoji } from "@/shared/domain/reactions";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/backend/security/request";
import { getWorkspaceRole } from "@/backend/services/invitations";

type Context = { params: Promise<{ roomId: string }> };

const reactionSchema = z.object({ reaction: z.string().max(20).refine((e) => findEmoji(e) !== undefined) });

// Checks the request and membership. Returns who and where, or the refusal.
async function member(request: Request, { params }: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json({ error: "Please log in." }, { status: 401 });
  }

  const { roomId } = await params;
  const userId = session.user.id;
  if (!/^[a-f0-9]{12}$/.test(roomId) || (await getWorkspaceRole(roomId, userId)) === null) {
    return Response.json({ error: "Room not found." }, { status: 404 });
  }
  return { roomId, userId };
}

// Records "I'm here" and returns everyone seen in the last 15 seconds.
export async function POST(request: Request, context: Context) {
  try {
    const who = await member(request, context);
    if (who instanceof Response) return who;

    const limited = await rateLimit(`presence|${who.roomId}|${who.userId}`, RATE_LIMITS.presencePing);
    if (limited) return limited;

    const online = await recordPresenceAndListOnline(who.roomId, who.userId);
    return Response.json({ online }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[presence] check-in failed", error);
    return Response.json({ error: "Could not check who is online." }, { status: 500 });
  }
}

// Sends a reaction, which others see for a few seconds.
export async function PUT(request: Request, context: Context) {
  try {
    const who = await member(request, context);
    if (who instanceof Response) return who;

    const limited = await rateLimit(`reaction|${who.roomId}|${who.userId}`, RATE_LIMITS.presenceReaction);
    if (limited) return limited;

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = reactionSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json({ error: "Unknown reaction." }, { status: 400 });
    }

    await setMemberReaction(who.roomId, who.userId, parsed.data.reaction);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[presence] reaction failed", error);
    return Response.json({ error: "Could not send the reaction." }, { status: 500 });
  }
}