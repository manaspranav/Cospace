import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { detectImageType, MAX_IMAGE_BYTES } from "@/shared/domain/image-type";
import { rateLimit } from "@/backend/security/rate-limit";
import { rejectUntrustedOrigin } from "@/backend/security/request";
import { canEditBoard } from "@/backend/services/access";
import { getWorkspaceRole } from "@/backend/services/invitations";
import { saveImage } from "@/backend/services/storage";

type Context = { params: Promise<{ roomId: string }> };

const fail = (status: number, error: string) => Response.json({ error }, { status });

// Reads the body, giving up as soon as it grows past the limit.
async function readLimitedBytes(request: Request): Promise<Buffer | null> {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

// The request body is the image file itself.
export async function POST(request: Request, { params }: Context) {
  const blocked = rejectUntrustedOrigin(request);
  if (blocked) return blocked;

  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return fail(401, "Please log in.");

    const { roomId } = await params;
    if (!/^[a-f0-9]{12}$/.test(roomId)) return fail(404, "Room not found.");
    if ((await getWorkspaceRole(roomId, session.user.id)) === null) {
      return fail(404, "Room not found.");
    }

    if (!(await canEditBoard(roomId, session.user.id))) {
      return fail(403, "You can view this board but not edit it.");
    }

    const limited = await rateLimit(`upload-image|${session.user.id}`, 20);
    if (limited) return limited;

    const bytes = await readLimitedBytes(request);
    if (bytes === null) return fail(413, "Images must be 5 MB or smaller.");

    const extension = detectImageType(bytes);
    if (!extension) return fail(415, "Only PNG, JPEG, GIF and WebP images are allowed.");

    const imageId = await saveImage(roomId, bytes, extension);
    return Response.json({ imageId }, { status: 201 });
  } catch (error) {
    console.error("[images] upload failed", error);
    return fail(500, "Could not upload the image.");
  }
}
