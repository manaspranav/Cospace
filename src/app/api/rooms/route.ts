import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { auth } from "@/backend/auth/auth";
import { createRoomWithOwner } from "@/backend/repositories/rooms";
import { createRoomSchema } from "@/shared/validation/rooms";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/backend/security/request";

export async function POST(request: Request) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json(
      { error: "Please log in to create a room." },
      { status: 401 }
    );
  }

  const limited = await rateLimit(`create-room|${session.user.id}`, RATE_LIMITS.createRoom);
  if (limited) return limited;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createRoomSchema.safeParse(body.data);

  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  }

  const { roomName, visibility } = parsed.data;

  const roomId = randomBytes(6).toString("hex");

  try {
    await createRoomWithOwner(roomId, roomName, visibility, session.user.id);
  } catch (error) {
    console.error("[rooms] create failed for user", session.user.id, error);
    return Response.json({ error: "Could not create the room." }, { status: 500 });
  }

  return Response.json({ roomId });
}