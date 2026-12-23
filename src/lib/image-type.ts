export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const IMAGE_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
} as const;

export type ImageExtension = keyof typeof IMAGE_TYPES;

// An ID made by the server: a random UUID plus a known extension.
export const IMAGE_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(png|jpg|gif|webp)$/;

// Works out the type from the file's first bytes, never from its name or the
// browser's Content-Type. Returns null for anything else, including SVG.
export function detectImageType(bytes: Uint8Array): ImageExtension | null {
  const has = (offset: number, signature: number[]) =>
    signature.every((byte, i) => bytes[offset + i] === byte);

  if (has(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (has(0, [0xff, 0xd8, 0xff])) return "jpg";
  if (has(0, [0x47, 0x49, 0x46, 0x38])) return "gif"; // "GIF8"
  // "RIFF", four size bytes, then "WEBP"
  if (has(0, [0x52, 0x49, 0x46, 0x46]) && has(8, [0x57, 0x45, 0x42, 0x50])) return "webp";
  return null;
}
