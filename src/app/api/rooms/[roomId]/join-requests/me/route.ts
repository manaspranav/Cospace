import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { getJoinStatus } from "@/backend/services/access";

export async function GET(_request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Please log in." }, { status: 401 });
  const { roomId } = await params;
  return Response.json(
    { status: await getJoinStatus(roomId, session.user.id) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
