import { detectImageType, IMAGE_TYPES } from "@/shared/domain/image-type";
import { rateLimit } from "@/backend/security/rate-limit";
import { loadFile, MAX_FILE_BYTES, sendMessage } from "@/backend/services/chat";
import { chatMember, fail, type Context } from "@/backend/services/chat-access";

export async function POST(request: Request, context: Context) {
  const who = await chatMember(request, context);
  if (who instanceof Response) return who;
  const limited = await rateLimit(`chat-file|${who.userId}`, 10);
  if (limited) return limited;
  const tooBig = () => fail(413, "Files must be 2 MB or smaller.");
  if (Number(request.headers.get("content-length")) > MAX_FILE_BYTES) return tooBig();
  const name = (new URL(request.url).searchParams.get("name") ?? "").replace(/[\x00-\x1f/\\]/g, "").trim().slice(-120);
  const data = Buffer.from(await request.arrayBuffer());
  if (!name || data.length === 0) return fail(400, "Choose a file that is not empty.");
  if (data.length > MAX_FILE_BYTES) return tooBig();
  await sendMessage(who.roomId, who.userId, name, who.conversation, { name, image: detectImageType(data) !== null, data });
  return new Response(null, { status: 201 });
}

// Only real images are shown in the page. Everything else is downloaded.
export async function GET(request: Request, context: Context) {
  const who = await chatMember(request, context);
  if (who instanceof Response) return who;
  const id = Number(new URL(request.url).searchParams.get("id"));
  const file = Number.isSafeInteger(id) && id > 0 ? await loadFile(who.roomId, who.userId, id) : null;
  if (!file) return fail(404, "File not found.");
  const type = detectImageType(file.data);
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": type ? IMAGE_TYPES[type] : "application/octet-stream",
      "Content-Disposition": `${type ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
