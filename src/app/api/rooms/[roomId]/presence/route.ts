import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { findEmoji } from "@/lib/reactions";
import { readJsonBody, rejectUntrustedOrigin } from "@/lib/security/request";
import { getWorkspaceRole } from "@/server/invitations";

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

    await pool.query(
      "UPDATE workspace_member SET last_seen_at = now() WHERE workspace_id = $1 AND user_id = $2",
      [who.roomId, who.userId]
    );
    const { rows } = await pool.query(
      `SELECT u.id AS "userId", u.name,
              CASE WHEN m.reacted_at > now() - interval '8 seconds' THEN m.reaction END AS reaction,
              m.reacted_at AS "reactedAt"
       FROM workspace_member m
       JOIN "user" u ON u.id = m.user_id
       WHERE m.workspace_id = $1 AND m.last_seen_at > now() - interval '15 seconds'
       ORDER BY u.name`,
      [who.roomId]
    );
    return Response.json({ online: rows }, { headers: { "Cache-Control": "no-store" } });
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

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = reactionSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json({ error: "Unknown reaction." }, { status: 400 });
    }

    await pool.query(
      `UPDATE workspace_member SET reaction = $3, reacted_at = now()
       WHERE workspace_id = $1 AND user_id = $2`,
      [who.roomId, who.userId, parsed.data.reaction]
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[presence] reaction failed", error);
    return Response.json({ error: "Could not send the reaction." }, { status: 500 });
  }
}