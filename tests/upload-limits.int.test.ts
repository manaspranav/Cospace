import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { MAX_FILE_BYTES } from "@/backend/services/chat";
import { MAX_IMAGE_BYTES } from "@/shared/domain/image-type";
import { GET, POST } from "@/app/api/rooms/[roomId]/chat/file/route";
import { POST as uploadImage } from "@/app/api/rooms/[roomId]/images/route";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));
// Keep image uploads off the disk during tests.
vi.mock("@/backend/services/storage", () => ({
  saveImage: vi.fn(async () => "test-image"),
  saveBoardImage: vi.fn(async () => ({ ok: true, imageId: "test-image" })),
}));

const getSession = vi.mocked(auth.api.getSession);
let owner: string;
let outsider: string;
let roomId: string;

const CHUNK = 64 * 1024;
const context = () => ({ params: Promise.resolve({ roomId }) });
const fileUrl = (query = "name=notes.txt") => `http://localhost:3000/api/rooms/${roomId}/chat/file?${query}`;

function loginAs(userId: string | null) {
  getSession.mockResolvedValue(userId ? ({ user: { id: userId } } as never) : null);
}

// A body sent in pieces with no Content-Length, like a chunked request.
// `sent` records how much the server actually pulled from it.
function streamed(total: number) {
  const sent = { bytes: 0, cancelled: false };
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        const size = Math.min(CHUNK, total - sent.bytes);
        if (size === 0) return controller.close();
        sent.bytes += size;
        controller.enqueue(new Uint8Array(size).fill(97));
      },
      cancel() {
        sent.cancelled = true;
      },
    },
    { highWaterMark: 0 }
  );
  return { stream, sent };
}

function post(url: string, body: BodyInit, headers: Record<string, string> = {}) {
  return new Request(url, { method: "POST", body, headers, duplex: "half" } as RequestInit);
}

const upload = (body: BodyInit, headers?: Record<string, string>) =>
  POST(post(fileUrl(), body, headers), context());

async function storedFiles(): Promise<number> {
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM chat_message WHERE workspace_id = $1", [roomId]);
  return rows[0].n;
}

async function deleteOwnedRateLimits() {
  await pool.query(`DELETE FROM "rateLimit" WHERE key = ANY($1::text[])`, [
    [
      `api|chat-file|${owner}`,
      `api|chat-file|${outsider}`,
      `api|upload-image|${owner}`,
      `api|upload-image|${outsider}`,
    ],
  ]);
}

beforeAll(async () => {
  owner = await createUser("owner");
  outsider = await createUser("outsider");
  roomId = await createWorkspace(owner);
});

afterAll(async () => {
  await deleteOwnedRateLimits();
  await deleteUsers([owner, outsider]);
  await pool.end();
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  await pool.query("DELETE FROM chat_message WHERE workspace_id = $1", [roomId]);
  await deleteOwnedRateLimits();
  loginAs(owner);
});

describe("chat file upload limits", () => {
  it("stores a normal file that can be downloaded unchanged", async () => {
    expect((await upload("hello")).status).toBe(201);
    const { rows } = await pool.query("SELECT id FROM chat_message WHERE workspace_id = $1", [roomId]);
    const download = await GET(new Request(fileUrl(`id=${rows[0].id}`)), context());
    expect(await download.text()).toBe("hello");
  });

  it("accepts a streamed file exactly at the limit", async () => {
    expect((await upload(streamed(MAX_FILE_BYTES).stream)).status).toBe(201);
  });

  it("rejects a file one byte over the limit", async () => {
    expect((await upload(new Uint8Array(MAX_FILE_BYTES + 1))).status).toBe(413);
    expect(await storedFiles()).toBe(0);
  });

  it("rejects a large declared Content-Length without reading the body", async () => {
    const { stream, sent } = streamed(10 * MAX_FILE_BYTES);
    const response = await upload(stream, { "Content-Length": String(10 * MAX_FILE_BYTES) });
    expect(response.status).toBe(413);
    expect(sent.bytes).toBe(0);
  });

  it.each([
    ["no Content-Length", {}],
    ["a false, small Content-Length", { "Content-Length": "5" }],
  ])("stops reading an oversized stream with %s", async (_label, headers) => {
    const { stream, sent } = streamed(10 * MAX_FILE_BYTES);
    const response = await upload(stream, headers);
    expect(response.status).toBe(413);
    expect(sent.bytes).toBeLessThanOrEqual(MAX_FILE_BYTES + CHUNK);
    expect(sent.cancelled).toBe(true);
    expect(await storedFiles()).toBe(0);
  });

  it("still rejects an empty file", async () => {
    expect((await upload("")).status).toBe(400);
  });

  it.each([
    ["an unauthenticated visitor", null, 401],
    ["someone outside the room", "outsider", 404],
  ])("refuses %s without reading the body", async (_label, who, status) => {
    loginAs(who && outsider);
    const { stream, sent } = streamed(CHUNK);
    expect((await upload(stream)).status).toBe(status);
    expect(sent.bytes).toBe(0);
  });
});

describe("image upload limits", () => {
  const url = () => `http://localhost:3000/api/rooms/${roomId}/images`;
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

  it("still accepts a valid image", async () => {
    expect((await uploadImage(post(url(), png), context())).status).toBe(201);
  });

  it("stops reading an oversized stream", async () => {
    const { stream, sent } = streamed(4 * MAX_IMAGE_BYTES);
    expect((await uploadImage(post(url(), stream), context())).status).toBe(413);
    expect(sent.bytes).toBeLessThanOrEqual(MAX_IMAGE_BYTES + CHUNK);
  });
});
