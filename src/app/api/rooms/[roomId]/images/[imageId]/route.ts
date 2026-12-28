import { headers } from "next/headers";
import { auth } from "@/backend/auth/auth";
import { getWorkspaceRole } from "@/backend/services/invitations";
import { loadImage } from "@/backend/services/storage";

type Context = { params: Promise<{ roomId: string; imageId: string }> };

const fail = (status: number, error: string) => Response.json({ error }, { status });

// Images are only served to members of the room they were uploaded to.
export async function GET(_request: Request, { params }: Context) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return fail(401, "Please log in.");

    const { roomId, imageId } = await params;
    if (!/^[a-f0-9]{12}$/.test(roomId)) return fail(404, "Image not found.");
    if ((await getWorkspaceRole(roomId, session.user.id)) === null) {
      return fail(404, "Image not found.");
    }

    const image = await loadImage(roomId, imageId);
    if (!image) return fail(404, "Image not found.");

    return new Response(new Uint8Array(image.bytes), {
      headers: {
        "Content-Type": image.type,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    console.error("[images] load failed", error);
    return fail(500, "Could not load the image.");
  }
}
