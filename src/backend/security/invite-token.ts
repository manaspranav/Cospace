import "@/backend/security/server-only";
import { createHash, randomBytes } from "node:crypto";

// SHA-256 is enough here: the token is 32 random bytes, so it cannot be guessed.
// (Slow hashes like bcrypt are for guessable secrets such as passwords.)
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// The token goes into the invite link. Only its hash is stored in the database.
export function generateInviteToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashInviteToken(token) };
}
