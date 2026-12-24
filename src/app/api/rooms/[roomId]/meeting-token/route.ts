import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { canEditBoard } from "@/server/access";
import { rateLimit } from "@/lib/security/rate-limit";
import { rejectUntrustedOrigin } from "@/lib/security/request";
import { getWorkspaceRole } from "@/server/invitations";
import { createMeetingToken } from "@/server/meeting";

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return fail(401, "Please log in.");

    const { roomId } = await params;
    // Only current members: waiting, removed and blocked people are not.
    if (!/^[a-f0-9]{12}$/.test(roomId) || (await getWorkspaceRole(roomId, session.user.id)) === null) {
      return fail(404, "Room not found.");
    }

    const limited = await rateLimit(`meeting-token|${session.user.id}`, 20);
    if (limited) return limited;

    const pass = await createMeetingToken(roomId, session.user.id, session.user.name, await canEditBoard(roomId, session.user.id));
    if (!pass) return fail(503, "Video meetings are not set up yet.");
    return Response.json(pass, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[meeting] token failed", error);
    return fail(500, "Could not join the meeting.");
  }
}
