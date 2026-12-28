import { existsSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { POST as chatFilePost } from "@/app/api/rooms/[roomId]/chat/file/route";
import { PATCH as chatReadPatch } from "@/app/api/rooms/[roomId]/chat/route";
import { POST as imagePost } from "@/app/api/rooms/[roomId]/images/route";
import { PATCH as boardPatch, PUT as boardPut } from "@/app/api/rooms/[roomId]/board/route";
import { POST as presencePost, PUT as reactionPut } from "@/app/api/rooms/[roomId]/presence/route";
import { POST as meetingKeepPost, PATCH as meetingRulesPatch } from "@/app/api/rooms/[roomId]/meeting/route";
import { PATCH as renamePatch } from "@/app/api/rooms/[roomId]/route";
import { RATE_LIMITS } from "@/backend/security/rate-limit";
import {
  cleanupOrphanBoardImages,
  pruneBoardDeletions,
} from "@/backend/services/retention";
import {
  deleteImageFile,
  loadImage,
  saveBoardImage,
} from "@/backend/services/storage";
import { deleteWorkspace } from "@/backend/services/workspaces";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);
// Minimal valid 1x1 PNG header bytes (passes detectImageType).
const MINI_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ...Array.from({ length: 100 }, (_, i) => i % 256),
]);

const userIds: string[] = [];
const roomIds: string[] = [];
let owner: string;
let member: string;
let outsider: string;
let roomId: string;

function loginAs(userId: string | null, name = "Tester") {
  getSession.mockResolvedValue(
    userId ? ({ user: { id: userId, name, email: `${userId}@example.com` } } as never) : null
  );
}

function imagePath(rId: string, imgId: string) {
  return path.resolve(process.cwd(), "uploads", rId, imgId);
}

async function deleteOwnedRateLimits(ids: string[]) {
  if (ids.length === 0) return;
  await pool.query(
    `DELETE FROM "rateLimit"
     WHERE key LIKE 'api|%'
       AND split_part(key, '|', array_length(string_to_array(key, '|'), 1)) = ANY($1::text[])`,
    [ids]
  );
}

beforeAll(async () => {
  owner = await createUser("m3-owner");
  member = await createUser("m3-member");
  outsider = await createUser("m3-outsider");
  userIds.push(owner, member, outsider);
});

beforeEach(async () => {
  vi.unstubAllEnvs();
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  roomId = await createWorkspace(owner, "private");
  roomIds.push(roomId);
  await pool.query(
    `INSERT INTO workspace_member (workspace_id, user_id, role)
     VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING`,
    [roomId, member]
  );
  await deleteOwnedRateLimits(userIds);
  loginAs(owner);
});

afterAll(async () => {
  for (const rId of roomIds) {
    await deleteWorkspace(rId, owner).catch(() => {});
  }
  await deleteOwnedRateLimits(userIds);
  await deleteUsers(userIds);
  await pool.end();
});

describe("M3 storage quotas", () => {
  it("enforces workspace chat attachment quota and rejects oversized files", async () => {
    vi.stubEnv("MAX_WORKSPACE_CHAT_FILE_BYTES", "150");

    // 100 bytes succeeds.
    const okRes = await chatFilePost(
      new Request(`http://localhost:3000/api/rooms/${roomId}/chat/file?name=a.txt`, {
        method: "POST",
        body: Buffer.alloc(100, "a"),
      }),
      { params: Promise.resolve({ roomId }) }
    );
    expect(okRes.status).toBe(201);

    // Another 100 bytes exceeds 150-byte quota -> 413 and no extra row stored.
    const overRes = await chatFilePost(
      new Request(`http://localhost:3000/api/rooms/${roomId}/chat/file?name=b.txt`, {
        method: "POST",
        body: Buffer.alloc(100, "b"),
      }),
      { params: Promise.resolve({ roomId }) }
    );
    expect(overRes.status).toBe(413);

    const { rows } = await pool.query(
      "SELECT count(*)::int AS c FROM chat_message WHERE workspace_id = $1 AND file_data IS NOT NULL",
      [roomId]
    );
    expect(rows[0].c).toBe(1);

    // Individual oversized file (> 2 MiB) is rejected regardless of quota.
    vi.stubEnv("MAX_WORKSPACE_CHAT_FILE_BYTES", String(50 * 1024 * 1024));
    const hugeRes = await chatFilePost(
      new Request(`http://localhost:3000/api/rooms/${roomId}/chat/file?name=huge.bin`, {
        method: "POST",
        body: Buffer.alloc(2 * 1024 * 1024 + 1, "x"),
      }),
      { params: Promise.resolve({ roomId }) }
    );
    expect(hugeRes.status).toBe(413);
  });

  it("serializes concurrent chat uploads so only one fits inside the quota", async () => {
    vi.stubEnv("MAX_WORKSPACE_CHAT_FILE_BYTES", "150");
    const upload = (n: number) =>
      chatFilePost(
        new Request(`http://localhost:3000/api/rooms/${roomId}/chat/file?name=f${n}.txt`, {
          method: "POST",
          body: Buffer.alloc(100, "z"),
        }),
        { params: Promise.resolve({ roomId }) }
      );

    const results = await Promise.all([upload(1), upload(2), upload(3)]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 413, 413]);
  });

  it("enforces workspace board image quota and serializes concurrent uploads", async () => {
    // Allow exactly 1 MINI_PNG (116 bytes) but not 2.
    vi.stubEnv("MAX_WORKSPACE_IMAGE_BYTES", String(MINI_PNG.length + 10));

    const upload = () =>
      imagePost(
        new Request(`http://localhost:3000/api/rooms/${roomId}/images`, {
          method: "POST",
          body: MINI_PNG,
        }),
        { params: Promise.resolve({ roomId }) }
      );

    const results = await Promise.all([upload(), upload(), upload()]);
    const ok = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status === 413);
    expect(ok).toHaveLength(1);
    expect(rejected).toHaveLength(2);

    const { imageId } = await ok[0].json();
    expect(existsSync(imagePath(roomId, imageId))).toBe(true);

    const { rows } = await pool.query(
      "SELECT count(*)::int AS c FROM board_image WHERE workspace_id = $1",
      [roomId]
    );
    expect(rows[0].c).toBe(1);

    // Rejects unauthorized outsider upload.
    loginAs(outsider);
    const outRes = await upload();
    expect(outRes.status).toBe(404);

    // Blocks path traversal in storage helpers.
    expect(await loadImage(roomId, "../../.env.local")).toBeNull();
    expect(await deleteImageFile(roomId, "../../.env.local")).toBe(false);
  });

  it("cleans up tracked board images and room folder on permanent workspace deletion", async () => {
    const saved = await saveBoardImage(roomId, owner, MINI_PNG, "png");
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;

    const fullPath = imagePath(roomId, saved.imageId);
    expect(existsSync(fullPath)).toBe(true);

    expect(await deleteWorkspace(roomId, owner)).toBe(true);
    expect(existsSync(fullPath)).toBe(false);

    const { rows } = await pool.query(
      "SELECT count(*)::int AS c FROM board_image WHERE workspace_id = $1",
      [roomId]
    );
    expect(rows[0].c).toBe(0);
  });
});

describe("M3 retention and safe orphan image cleanup", () => {
  it("prunes only board_deletion rows older than retention period and is idempotent", async () => {
    await pool.query(
      `INSERT INTO board_deletion (workspace_id, element, deleted_by, deleted_at)
       VALUES
         ($1, '{"id":"old","type":"text","color":"#000000","size":16,"x":0,"y":0,"text":"Old"}'::jsonb, 'Owner', now() - interval '91 days'),
         ($1, '{"id":"recent","type":"text","color":"#000000","size":16,"x":0,"y":0,"text":"Recent"}'::jsonb, 'Owner', now() - interval '10 days')`,
      [roomId]
    );

    const first = await pruneBoardDeletions(90);
    expect(first.deletedRecords).toBeGreaterThanOrEqual(1);

    const { rows } = await pool.query(
      `SELECT element->>'id' AS id FROM board_deletion WHERE workspace_id = $1`,
      [roomId]
    );
    expect(rows.map((r) => r.id)).toEqual(["recent"]);

    // Second run is a clean no-op for this room.
    const second = await pruneBoardDeletions(90);
    expect(second.deletedRecords).toBe(0);
  });

  it("never deletes active, recoverable, or fresh images — deletes only aged orphans", async () => {
    const active = await saveBoardImage(roomId, owner, MINI_PNG, "png");
    const recoverable = await saveBoardImage(roomId, owner, MINI_PNG, "png");
    const freshOrphan = await saveBoardImage(roomId, owner, MINI_PNG, "png");
    const agedOrphan = await saveBoardImage(roomId, owner, MINI_PNG, "png");
    if (!active.ok || !recoverable.ok || !freshOrphan.ok || !agedOrphan.ok) {
      throw new Error("Expected image uploads to succeed.");
    }

    // Put `active` on the live board and `recoverable` inside board_deletion.
    await pool.query(
      `INSERT INTO board (workspace_id, elements, version)
       VALUES ($1, $2::jsonb, 1)`,
      [
        roomId,
        JSON.stringify([
          { id: "el-active", type: "image", imageId: active.imageId, color: "#000000", x: 0, y: 0, w: 50, h: 50 },
        ]),
      ]
    );
    await pool.query(
      `INSERT INTO board_deletion (workspace_id, element, deleted_by, deleted_at)
       VALUES ($1, $2::jsonb, 'Owner', now() - interval '5 days')`,
      [
        roomId,
        JSON.stringify({ id: "el-rec", type: "image", imageId: recoverable.imageId, color: "#000000", x: 0, y: 0, w: 50, h: 50 }),
      ]
    );

    // Age active, recoverable, and agedOrphan past 24h; leave freshOrphan new.
    await pool.query(
      `UPDATE board_image
       SET created_at = now() - interval '48 hours'
       WHERE workspace_id = $1 AND image_id = ANY($2::text[])`,
      [roomId, [active.imageId, recoverable.imageId, agedOrphan.imageId]]
    );

    const summary = await cleanupOrphanBoardImages(24);
    expect(summary.removed).toBeGreaterThanOrEqual(1);
    expect(summary.failed).toBe(0);

    expect(existsSync(imagePath(roomId, active.imageId))).toBe(true);
    expect(existsSync(imagePath(roomId, recoverable.imageId))).toBe(true);
    expect(existsSync(imagePath(roomId, freshOrphan.imageId))).toBe(true);
    expect(existsSync(imagePath(roomId, agedOrphan.imageId))).toBe(false);
  });
});

describe("M3 write API rate limiting", () => {
  it("enforces per-user rate limits with Retry-After without affecting other users", async () => {
    // Exhaust presencePing limit for owner in roomId.
    await pool.query(
      `INSERT INTO "rateLimit" (id, key, count, "lastRequest")
       VALUES (gen_random_uuid()::text, $1, $2, $3::bigint)`,
      [`api|presence|${roomId}|${owner}`, RATE_LIMITS.presencePing, Date.now()]
    );

    const blocked = await presencePost(
      new Request(`http://localhost:3000/api/rooms/${roomId}/presence`, { method: "POST" }),
      { params: Promise.resolve({ roomId }) }
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);

    // Another member in the same room is unaffected.
    loginAs(member);
    const otherOk = await presencePost(
      new Request(`http://localhost:3000/api/rooms/${roomId}/presence`, { method: "POST" }),
      { params: Promise.resolve({ roomId }) }
    );
    expect(otherOk.status).toBe(200);
  });

  it("allows normal rapid board autosave and blocks runaway floods", async () => {
    // 10 rapid saves succeed comfortably under 120/min.
    let version = 0;
    for (let i = 0; i < 5; i++) {
      const res = await boardPut(
        new Request(`http://localhost:3000/api/rooms/${roomId}/board`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ elements: [], version }),
        }),
        { params: Promise.resolve({ roomId }) }
      );
      expect(res.status).toBe(200);
      version = (await res.json()).version;
    }

    // Set counter to limit and verify 429 + Retry-After on board save and rename/background/reaction/meeting/chat-read.
    const now = Date.now();
    await pool.query(
      `INSERT INTO "rateLimit" (id, key, count, "lastRequest") VALUES
         (gen_random_uuid()::text, $1, $2, $13::bigint),
         (gen_random_uuid()::text, $3, $4, $13::bigint),
         (gen_random_uuid()::text, $5, $6, $13::bigint),
         (gen_random_uuid()::text, $7, $8, $13::bigint),
         (gen_random_uuid()::text, $9, $10, $13::bigint),
         (gen_random_uuid()::text, $11, $12, $13::bigint)
       ON CONFLICT (key) DO UPDATE SET count = EXCLUDED.count, "lastRequest" = EXCLUDED."lastRequest"`,
      [
        `api|board-save|${roomId}|${owner}`, RATE_LIMITS.boardSave,
        `api|board-bg|${roomId}|${owner}`, RATE_LIMITS.boardBackground,
        `api|reaction|${roomId}|${owner}`, RATE_LIMITS.presenceReaction,
        `api|meeting-keep|${roomId}|${owner}`, RATE_LIMITS.meetingKeepAlive,
        `api|meeting-rules|${roomId}|${owner}`, RATE_LIMITS.meetingRules,
        `api|room-rename|${roomId}|${owner}`, RATE_LIMITS.roomRename,
        now,
      ]
    );

    expect(
      (await boardPut(new Request(`http://localhost:3000/api/rooms/${roomId}/board`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ elements: [], version }) }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(429);
    expect(
      (await boardPatch(new Request(`http://localhost:3000/api/rooms/${roomId}/board`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ background: "grid" }) }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(429);
    expect(
      (await reactionPut(new Request(`http://localhost:3000/api/rooms/${roomId}/presence`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reaction: "👍" }) }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(429);
    expect(
      (await meetingKeepPost(new Request(`http://localhost:3000/api/rooms/${roomId}/meeting`, { method: "POST" }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(429);
    expect(
      (await meetingRulesPatch(new Request(`http://localhost:3000/api/rooms/${roomId}/meeting`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ policy: "everyone" }) }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(429);
    expect(
      (await renamePatch(new Request(`http://localhost:3000/api/rooms/${roomId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ roomName: "Renamed Room" }) }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(429);

    // Chat read receipt limit also returns 429.
    await pool.query(
      `INSERT INTO "rateLimit" (id, key, count, "lastRequest")
       VALUES (gen_random_uuid()::text, $1, $2, $3::bigint)`,
      [`api|chat-read|${roomId}|${owner}`, RATE_LIMITS.chatRead, now]
    );
    expect(
      (await chatReadPatch(new Request(`http://localhost:3000/api/rooms/${roomId}/chat`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lastId: 1 }) }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(429);
  });

  it("refuses logged-out requests with 401 on protected routes", async () => {
    loginAs(null);
    expect(
      (await boardPut(new Request(`http://localhost:3000/api/rooms/${roomId}/board`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ elements: [], version: 0 }) }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(401);
    expect(
      (await presencePost(new Request(`http://localhost:3000/api/rooms/${roomId}/presence`, { method: "POST" }), { params: Promise.resolve({ roomId }) })).status
    ).toBe(401);
  });
});
