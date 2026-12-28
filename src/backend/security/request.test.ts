import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readJsonBody, rejectUntrustedOrigin } from "./request";

function post(body: string, headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/test", {
    method: "POST",
    headers,
    body,
  });
}

describe("rejectUntrustedOrigin", () => {
  beforeEach(() => {
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows requests with no Origin header (non-browser clients)", () => {
    expect(rejectUntrustedOrigin(post("{}"))).toBeNull();
  });

  it("allows our own origin", () => {
    const request = post("{}", { Origin: "http://localhost:3000" });
    expect(rejectUntrustedOrigin(request)).toBeNull();
  });

  it("blocks another website with 403", async () => {
    const request = post("{}", { Origin: "https://evil.example" });
    const response = rejectUntrustedOrigin(request);
    expect(response?.status).toBe(403);
    expect(await response?.json()).toEqual({ error: "Forbidden." });
  });

  it("blocks the same host on a different port or scheme", () => {
    for (const origin of ["http://localhost:3001", "https://localhost:3000"]) {
      expect(rejectUntrustedOrigin(post("{}", { Origin: origin }))?.status).toBe(403);
    }
  });

  it("blocks a look-alike host", () => {
    const request = post("{}", { Origin: "http://localhost:3000.evil.example" });
    expect(rejectUntrustedOrigin(request)?.status).toBe(403);
  });

  it("compares origins even if the configured URL has a path", () => {
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000/");
    const request = post("{}", { Origin: "http://localhost:3000" });
    expect(rejectUntrustedOrigin(request)).toBeNull();
  });
});

describe("readJsonBody", () => {
  it("parses valid JSON", async () => {
    const result = await readJsonBody(post('{"roomName":"Team"}'));
    expect(result).toEqual({ ok: true, data: { roomName: "Team" } });
  });

  it("returns 400 for invalid JSON", async () => {
    const result = await readJsonBody(post("not json"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(400);
  });

  it("returns 413 when the declared Content-Length is too large", async () => {
    const result = await readJsonBody(post("{}", { "Content-Length": "999999" }), 100);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
  });

  it("returns 413 when the real body is too large, whatever the header says", async () => {
    const big = JSON.stringify({ junk: "x".repeat(500) });
    const result = await readJsonBody(post(big, { "Content-Length": "5" }), 100);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
  });

  it("accepts a body exactly at the limit", async () => {
    const body = '{"a":1}';
    const result = await readJsonBody(post(body), Buffer.byteLength(body));
    expect(result.ok).toBe(true);
  });

  it("stops reading a streamed body that has no Content-Length", async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          if (pulled === 1000) return controller.close();
          pulled++;
          controller.enqueue(new Uint8Array(10));
        },
      },
      { highWaterMark: 0 }
    );
    const request = new Request("http://localhost:3000/api/test", {
      method: "POST",
      body,
      duplex: "half",
    } as RequestInit);
    const result = await readJsonBody(request, 100);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
    expect(pulled).toBe(11);
  });
});
