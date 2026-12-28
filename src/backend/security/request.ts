import { getAppOrigin } from "@/backend/config/env";

const DEFAULT_MAX_BYTES = 10_000;

// Block browser requests that come from a different website.
export function rejectUntrustedOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (origin === null) return null;

  const allowed = getAppOrigin();

  if (origin !== allowed) {
    return Response.json({ error: "Forbidden." }, { status: 403 });
  }
  return null;
}

// Read a body without ever holding much more than maxBytes of it in memory.
// Returns null as soon as it is too big. Content-Length only lets us refuse
// early: it can be missing or wrong, so the bytes are counted as they arrive.
export async function readLimitedBytes(request: Request, maxBytes: number): Promise<Buffer | null> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return null;

  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

// Read a JSON body, refusing anything larger than maxBytes.
export async function readJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_BYTES
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const bytes = await readLimitedBytes(request, maxBytes);
  if (bytes === null) {
    return {
      ok: false,
      response: Response.json({ error: "Request too large." }, { status: 413 }),
    };
  }
  // Decodes like request.text() does (a leading byte-order mark is dropped).
  const text = new TextDecoder().decode(bytes);

  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      response: Response.json({ error: "Invalid JSON." }, { status: 400 }),
    };
  }
}