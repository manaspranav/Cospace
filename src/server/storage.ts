import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { IMAGE_ID, IMAGE_TYPES, type ImageExtension } from "@/lib/image-type";

// Local-disk storage for development. To move to cloud storage, replace this file.
const ROOT = path.join(process.cwd(), "uploads");

// The caller must already have checked membership, which also validates roomId.
export async function saveImage(
  roomId: string,
  bytes: Uint8Array,
  extension: ImageExtension
): Promise<string> {
  const imageId = `${randomUUID()}.${extension}`;
  await mkdir(path.join(ROOT, roomId), { recursive: true });
  await writeFile(path.join(ROOT, roomId, imageId), bytes);
  return imageId;
}

export async function loadImage(roomId: string, imageId: string) {
  // The pattern also blocks path tricks such as "../../.env.local".
  if (!IMAGE_ID.test(imageId)) return null;
  try {
    const bytes = await readFile(path.join(ROOT, roomId, imageId));
    const type = IMAGE_TYPES[imageId.split(".")[1] as ImageExtension];
    return { bytes, type };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
