import { z } from "zod";

export const MAX_DISPLAY_NAME_LENGTH = 80;

// ASCII control characters (0x00–0x1F, 0x7F) and C1 control characters (0x80–0x9F).
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;

// Dangerous Unicode bidirectional override, embedding, isolate, and mark characters
// commonly used to spoof text order / impersonate users (ALM, LRM, RLM, LRE..RLO, LRI..PDI).
const BIDI_CHARS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

export type DisplayNameResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

// Validates and trims a display name without silently truncating invalid input.
export function validateDisplayName(raw: unknown): DisplayNameResult {
  if (typeof raw !== "string") {
    return { ok: false, error: "Display name must be text." };
  }
  if (CONTROL_CHARS.test(raw)) {
    return { ok: false, error: "Display name cannot contain control characters." };
  }
  if (BIDI_CHARS.test(raw)) {
    return {
      ok: false,
      error: "Display name cannot contain bidirectional formatting characters.",
    };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Display name is required." };
  }
  if (trimmed.length > MAX_DISPLAY_NAME_LENGTH) {
    return {
      ok: false,
      error: `Display name must be ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, value: trimmed };
}

export const displayNameSchema = z
  .string()
  .superRefine((value, ctx) => {
    const result = validateDisplayName(value);
    if (!result.ok) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: result.error });
    }
  })
  .transform((value) => value.trim());
