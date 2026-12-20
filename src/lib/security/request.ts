const DEFAULT_MAX_BYTES = 10_000;

// Block browser requests that come from a different website.
export function rejectUntrustedOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (origin === null) return null;

  const allowed = new URL(
    process.env.BETTER_AUTH_URL ?? "http://localhost:3000"
  ).origin;

  if (origin !== allowed) {
    return Response.json({ error: "Forbidden." }, { status: 403 });
  }
  return null;
}

// Read a JSON body, refusing anything larger than maxBytes.
export async function readJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_BYTES
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const tooLarge = {
    ok: false as const,
    response: Response.json({ error: "Request too large." }, { status: 413 }),
  };

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return tooLarge;

  const text = await request.text();
  if (Buffer.byteLength(text) > maxBytes) return tooLarge;

  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      response: Response.json({ error: "Invalid JSON." }, { status: 400 }),
    };
  }
}