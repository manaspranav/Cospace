import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/backend/auth/auth";
import { rateLimit, RATE_LIMITS } from "@/backend/security/rate-limit";
import { readJsonBody, rejectUntrustedOrigin } from "@/backend/security/request";
import {
  acceptInvitation,
  getInvitationWorkspaceState,
} from "@/backend/services/invitations";

// Our tokens are always 43 URL-safe characters.
const bodySchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export async function POST(request: Request) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json({ error: "Please log in." }, { status: 401 });
  }

  // Counted before the token is checked, so guessing links is limited too.
  const limited = await rateLimit(`accept-invite|${session.user.id}`, RATE_LIMITS.acceptInvite);
  if (limited) return limited;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  // Every kind of bad link gets the same answer.
  const invalid = () =>
    Response.json({ error: "This invite link is not valid." }, { status: 404 });

  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) return invalid();

  try {
    const result = await acceptInvitation(parsed.data.token, session.user.id);
    if (!result) {
      // Distinguish archived workspace ONLY when the caller holds the real invite token.
      const state = await getInvitationWorkspaceState(parsed.data.token);
      if (state === "archived") {
        return Response.json(
          {
            error:
              "This workspace is archived and cannot currently accept new members.",
            archived: true,
          },
          { status: 410 }
        );
      }
      return invalid();
    }

    return Response.json({
      roomId: result.workspaceId,
      alreadyMember: result.alreadyMember,
      waiting: result.waiting ?? false,
    });
  } catch (error) {
    // The token is a secret, so it is never written to the log.
    console.error("[invitations] accept failed for user", session.user.id, error);
    return Response.json(
      { error: "Could not join the room." },
      { status: 500 }
    );
  }
}
