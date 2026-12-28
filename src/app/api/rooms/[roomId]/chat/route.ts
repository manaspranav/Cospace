import { z } from "zod";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { readJsonBody } from "@/backend/security/request";
import { listChats, loadChat, markRead, sendMessage } from "@/backend/services/chat";
import { chatMember, fail, type Context } from "@/backend/services/chat-access";

const message = z.strictObject({ body: z.string().trim().min(1).max(2000) });
const read = z.strictObject({ lastId: z.number().int().positive() });

export async function GET(request: Request, context: Context) {
  const who = await chatMember(request, context);
  if (who instanceof Response) return who;
  return Response.json({ ...(await loadChat(who.roomId, who.userId, who.conversation)), chats: await listChats(who.roomId, who.userId), userId: who.userId }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, context: Context) {
  const who = await chatMember(request, context);
  if (who instanceof Response) return who;
  const limited = await rateLimit(`chat|${who.userId}`, RATE_LIMITS.chatMessage);
  if (limited) return limited;
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = message.safeParse(body.data);
  if (!parsed.success) return fail(400, "Messages must be 1 to 2000 characters.");
  await sendMessage(who.roomId, who.userId, parsed.data.body, who.conversation);
  return new Response(null, { status: 201 });
}

export async function PATCH(request: Request, context: Context) {
  const who = await chatMember(request, context);
  if (who instanceof Response) return who;
  const limited = await rateLimit(`chat-read|${who.roomId}|${who.userId}`, RATE_LIMITS.chatRead);
  if (limited) return limited;
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = read.safeParse(body.data);
  if (!parsed.success) return fail(400, "Invalid request.");
  await markRead(who.roomId, who.userId, parsed.data.lastId, who.conversation);
  return new Response(null, { status: 204 });
}
