import "@/backend/security/server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { getWorkspaceImageQuotaBytes } from "@/backend/config/env";
import { pool } from "@/backend/db/pool";
import { IMAGE_ID, IMAGE_TYPES, type ImageExtension } from "@/shared/domain/image-type";

// Local-disk storage adapter for development. To migrate to cloud object storage
// (e.g. S3 / R2 / GCS), replace only the raw read/write/delete helpers below while
// preserving the transactional `board_image` accounting in PostgreSQL.
const ROOT = path.resolve(process.cwd(), "uploads");
const ROOM_ID = /^[a-f0-9]{12}$/;

function resolveRoomDir(roomId: string): string | null {
  if (!ROOM_ID.test(roomId)) return null;
  const resolved = path.resolve(ROOT, roomId);
  return resolved.startsWith(`${ROOT}${path.sep}`) ? resolved : null;
}

function resolveImagePath(roomId: string, imageId: string): string | null {
  if (!IMAGE_ID.test(imageId)) return null;
  const roomDir = resolveRoomDir(roomId);
  if (!roomDir) return null;
  const resolved = path.resolve(roomDir, imageId);
  return resolved.startsWith(`${roomDir}${path.sep}`) ? resolved : null;
}

async function writeImageBytes(
  roomId: string,
  imageId: string,
  bytes: Uint8Array
): Promise<void> {
  const roomDir = resolveRoomDir(roomId);
  const filePath = resolveImagePath(roomId, imageId);
  if (!roomDir || !filePath) {
    throw new Error("Invalid storage path.");
  }
  await mkdir(roomDir, { recursive: true });
  await writeFile(filePath, bytes);
}

// Removes a single stored image file. Returns true if deleted or already absent.
export async function deleteImageFile(
  roomId: string,
  imageId: string
): Promise<boolean> {
  const filePath = resolveImagePath(roomId, imageId);
  if (!filePath) return false;
  try {
    await unlink(filePath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return true;
    console.warn("[storage] could not remove image file", { roomId, imageId, error });
    return false;
  }
}

export type SaveImageResult =
  | { ok: true; imageId: string }
  | { ok: false; reason: "quota_exceeded" | "workspace_missing"; usedBytes?: number; quotaBytes?: number };

// Enforces per-workspace cumulative image quota inside a PostgreSQL transaction
// (locking the workspace row FOR UPDATE so concurrent uploads cannot bypass it)
// and keeps disk writes synchronized with the database record.
export async function saveBoardImage(
  roomId: string,
  uploadedBy: string,
  bytes: Uint8Array,
  extension: ImageExtension
): Promise<SaveImageResult> {
  if (!ROOM_ID.test(roomId)) {
    return { ok: false, reason: "workspace_missing" };
  }

  const quotaBytes = getWorkspaceImageQuotaBytes();
  const imageId = `${randomUUID()}.${extension}`;
  const client = await pool.connect();
  let fileWritten = false;
  let committed = false;

  try {
    await client.query("BEGIN");

    const { rowCount } = await client.query(
      "SELECT 1 FROM workspace WHERE id = $1 FOR UPDATE",
      [roomId]
    );
    if (rowCount === 0) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "workspace_missing" };
    }

    const { rows } = await client.query(
      `SELECT COALESCE(sum(byte_size), 0)::bigint AS used
       FROM board_image
       WHERE workspace_id = $1`,
      [roomId]
    );
    const usedBytes = Number(rows[0].used);
    if (usedBytes + bytes.length > quotaBytes) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "quota_exceeded", usedBytes, quotaBytes };
    }

    await client.query(
      `INSERT INTO board_image (workspace_id, image_id, byte_size, uploaded_by)
       VALUES ($1, $2, $3, $4)`,
      [roomId, imageId, bytes.length, uploadedBy]
    );

    await writeImageBytes(roomId, imageId, bytes);
    fileWritten = true;

    await client.query("COMMIT");
    committed = true;
    return { ok: true, imageId };
  } catch (error) {
    if (!committed) {
      await client.query("ROLLBACK").catch(() => {});
      if (fileWritten) {
        await deleteImageFile(roomId, imageId);
      }
    }
    throw error;
  } finally {
    client.release();
  }
}

// Legacy helper kept for compatibility if needed directly.
export async function saveImage(
  roomId: string,
  bytes: Uint8Array,
  extension: ImageExtension
): Promise<string> {
  const imageId = `${randomUUID()}.${extension}`;
  await writeImageBytes(roomId, imageId, bytes);
  return imageId;
}

export async function loadImage(roomId: string, imageId: string) {
  // Path validation blocks traversal tricks such as "../../.env.local".
  if (!resolveImagePath(roomId, imageId)) return null;
  try {
    const bytes = await readFile(path.join(ROOT, roomId, imageId));
    const type = IMAGE_TYPES[imageId.split(".")[1] as ImageExtension];
    return { bytes, type };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

// Removes all uploaded board images for a permanently deleted room.
export async function deleteRoomImages(roomId: string): Promise<void> {
  const roomDir = resolveRoomDir(roomId);
  if (!roomDir) return;
  try {
    await rm(roomDir, { recursive: true, force: true });
  } catch (error) {
    console.warn("[storage] could not remove room images", roomId, error);
  }
}
