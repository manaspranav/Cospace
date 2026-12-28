import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { rateLimit } from "@/lib/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/lib/security/request";
import { loadChat, markRead, sendMessage } from "@/server/chat";
import { getWorkspaceRole } from "@/server/invitations";

type Context = { params: Promise<{ roomId: string }> };

const fail = (status: number, error: string) => Response.json({ error }, { status });
const message = z.strictObject({ body: z.string().trim().min(1).max(2000) });
const read = z.strictObject({ lastId: z.number().int().positive() });

// Members only: blocked, removed and waiting people have no role.
async function member(request: Request, { params }: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return fail(401, "Please log in.");
  const { roomId } = await params;
  if (!/^[a-f0-9]{12}$/.test(roomId) || (await getWorkspaceRole(roomId, session.user.id)) === null) {
    return fail(404, "Room not found.");
  }
  return { roomId, userId: session.user.id };
}

export async function GET(request: Request, context: Context) {
  const who = await member(request, context);
  if (who instanceof Response) return who;
  return Response.json({ ...(await loadChat(who.roomId, who.userId)), userId: who.userId }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, context: Context) {
  const who = await member(request, context);
  if (who instanceof Response) return who;
  const limited = await rateLimit(`chat|${who.userId}`, 30);
  if (limited) return limited;
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = message.safeParse(body.data);
  if (!parsed.success) return fail(400, "Messages must be 1 to 2000 characters.");
  await sendMessage(who.roomId, who.userId, parsed.data.body);
  return new Response(null, { status: 201 });
}

export async function PATCH(request: Request, context: Context) {
  const who = await member(request, context);
  if (who instanceof Response) return who;
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = read.safeParse(body.data);
  if (!parsed.success) return fail(400, "Invalid request.");
  await markRead(who.roomId, who.userId, parsed.data.lastId);
  return new Response(null, { status: 204 });
}
