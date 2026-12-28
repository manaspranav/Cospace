import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/backend/security/request";
import { getMeeting, keepMeeting, leaveMeeting, listAttendance, listStarters, markInCall, replyToMeeting, setMeetingRule } from "@/backend/services/meeting-state";

type Context = { params: Promise<{ roomId: string }> };

const fail = (status: number, error: string) => Response.json({ error }, { status });
const schema = z.union([
  z.strictObject({ policy: z.enum(["owner", "selected", "everyone"]) }),
  z.strictObject({ userId: z.string().min(1).max(100), allowed: z.boolean() }),
]);

// Members only. Returns the room and what this person may do, or the refusal.
async function enter(request: Request, { params }: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return fail(401, "Please log in.");
  const { roomId } = await params;
  const meeting = /^[a-f0-9]{12}$/.test(roomId) ? await getMeeting(roomId, session.user.id) : null;
  return meeting ? { roomId, userId: session.user.id, meeting } : fail(404, "Room not found.");
}

export async function GET(request: Request, context: Context) {
  const who = await enter(request, context);
  if (who instanceof Response) return who;
  const members = who.meeting.role === "owner" ? await listStarters(who.roomId) : undefined;
  const attendance = who.meeting.role === "owner" && who.meeting.active ? await listAttendance(who.roomId) : undefined;
  return Response.json({ ...who.meeting, members, attendance }, { headers: { "Cache-Control": "no-store" } });
}

// Sent by people who are in the call.
export async function POST(request: Request, context: Context) {
  const who = await enter(request, context);
  if (who instanceof Response) return who;
  const limited = await rateLimit(`meeting-keep|${who.roomId}|${who.userId}`, RATE_LIMITS.meetingKeepAlive);
  if (limited) return limited;
  if (!(await keepMeeting(who.roomId, who.userId))) {
    return fail(403, "You are not currently in an active meeting.");
  }
  await markInCall(who.roomId, who.userId);
  return new Response(null, { status: 204 });
}

// "Decline" on the invitation.
export async function PUT(request: Request, context: Context) {
  const who = await enter(request, context);
  if (who instanceof Response) return who;
  const limited = await rateLimit(`meeting-reply|${who.roomId}|${who.userId}`, RATE_LIMITS.meetingReply);
  if (limited) return limited;
  await replyToMeeting(who.roomId, who.userId, "declined");
  return new Response(null, { status: 204 });
}

// Clears the signed-in user's own joined status when leaving a call.
export async function DELETE(request: Request, context: Context) {
  const who = await enter(request, context);
  if (who instanceof Response) return who;
  const limited = await rateLimit(`meeting-reply|${who.roomId}|${who.userId}`, RATE_LIMITS.meetingReply);
  if (limited) return limited;
  await leaveMeeting(who.roomId, who.userId);
  return new Response(null, { status: 204 });
}

export async function PATCH(request: Request, context: Context) {
  const who = await enter(request, context);
  if (who instanceof Response) return who;
  if (who.meeting.role !== "owner") return fail(403, "Only the room owner can change this.");
  const limited = await rateLimit(`meeting-rules|${who.roomId}|${who.userId}`, RATE_LIMITS.meetingRules);
  if (limited) return limited;
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.data);
  if (!parsed.success) return fail(400, "Invalid request.");
  await setMeetingRule(who.roomId, parsed.data);
  return new Response(null, { status: 204 });
}
