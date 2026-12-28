import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/backend/auth/auth";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import { saveBoardSchema } from "@/shared/validation/board";
import { loadBoard, saveBackground, saveBoard } from "@/backend/services/board";
import { canEditBoard } from "@/backend/services/access";
import { getWorkspaceRole } from "@/backend/services/invitations";

type Context = { params: Promise<{ roomId: string }> };

const MAX_BYTES = 1_000_000;
const backgroundSchema = z.strictObject({
  background: z.enum(["dots", "grid", "plain", "lavender", "cream", "mint"]),
});

const fail = (status: number, error: string) => Response.json({ error }, { status });

// Returns the room ID if the logged-in user is a member, otherwise the refusal.
async function memberRoom({ params }: Context): Promise<string | Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return fail(401, "Please log in.");

  const { roomId } = await params;
  if (!/^[a-f0-9]{12}$/.test(roomId)) return fail(404, "Room not found.");
  if ((await getWorkspaceRole(roomId, session.user.id)) === null) {
    return fail(404, "Room not found.");
  }
  return roomId;
}

// Like memberRoom, but also refuses view-only members.
async function editorRoom(context: Context): Promise<string | Response> {
  const roomId = await memberRoom(context);
  if (roomId instanceof Response) return roomId;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || !(await canEditBoard(roomId, session.user.id))) {
    return fail(403, "You can view this board but not edit it.");
  }
  return roomId;
}

// Reads the body, giving up as soon as it grows past the limit.
async function readLimitedText(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function GET(request: Request, context: Context) {
  try {
    const roomId = await memberRoom(context);
    if (roomId instanceof Response) return roomId;

    const session = await auth.api.getSession({ headers: await headers() });
    const canEdit = !!session && (await canEditBoard(roomId, session.user.id));
    const board = await loadBoard(roomId);
    // ?since=N means "I already have version N": skip the drawing if nothing is newer.
    const since = new URL(request.url).searchParams.get("since");
    const unchanged = since !== null && Number(since) >= board.version;

    return Response.json(unchanged ? { version: board.version } : board, {
      headers: { "Cache-Control": "no-store", "X-Can-Edit": String(canEdit) },
    });
  } catch (error) {
    console.error("[board] load failed", error);
    return fail(500, "Could not load the board.");
  }
}

export async function PUT(request: Request, context: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  try {
    const roomId = await editorRoom(context);
    if (roomId instanceof Response) return roomId;

    const text = await readLimitedText(request);
    if (text === null) return fail(413, "The board is too large to save.");

    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return fail(400, "Invalid request.");
    }

    const parsed = saveBoardSchema.safeParse(data);
    if (!parsed.success) return fail(400, "Invalid drawing data.");

    const session = await auth.api.getSession({ headers: await headers() });
    const version = await saveBoard(roomId, parsed.data.elements, parsed.data.version, session?.user.name);
    if (version === null) {
      return fail(409, "Someone else changed the board. Reload to see it.");
    }
    const { editors } = await loadBoard(roomId);
    return Response.json({ version, ...(editors && { editors }) });
  } catch (error) {
    console.error("[board] save failed", error);
    return fail(500, "Could not save the board.");
  }
}

export async function PATCH(request: Request, context: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  try {
    const roomId = await editorRoom(context);
    if (roomId instanceof Response) return roomId;

    const text = await readLimitedText(request);
    if (text === null) return fail(413, "Invalid request.");

    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return fail(400, "Invalid request.");
    }

    const parsed = backgroundSchema.safeParse(data);
    if (!parsed.success) return fail(400, "Unknown background.");

    await saveBackground(roomId, parsed.data.background);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[board] background failed", error);
    return fail(500, "Could not change the background.");
  }
}
