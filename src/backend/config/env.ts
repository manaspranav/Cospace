// Server-only environment configuration helpers.
// Read dynamically via functions so tests and deployments can override values at runtime.

export function getDatabaseUrl(): string | undefined {
  return process.env.DATABASE_URL;
}

export function getAppUrl(): string {
  return process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
}

export function getAppOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function getGoogleOAuthConfig(): { clientId: string; clientSecret: string } {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID as string,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
  };
}

export function getLiveKitConfig(): { url: string; key: string; secret: string } | null {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
  return url && key && secret ? { url, key, secret } : null;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function positiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

// Default: 50 MiB of cumulative chat attachments per workspace.
export function getWorkspaceChatQuotaBytes(): number {
  return positiveIntEnv("MAX_WORKSPACE_CHAT_FILE_BYTES", 50 * 1024 * 1024);
}

// Default: 100 MiB of cumulative whiteboard images per workspace.
export function getWorkspaceImageQuotaBytes(): number {
  return positiveIntEnv("MAX_WORKSPACE_IMAGE_BYTES", 100 * 1024 * 1024);
}

// Default: retain deleted board elements for 90 days for recovery.
export function getBoardDeletionRetentionDays(): number {
  return positiveIntEnv("BOARD_DELETION_RETENTION_DAYS", 90);
}

// Default: keep unreferenced uploaded images for 24 hours before orphan cleanup
// so in-flight uploads that haven't been saved to the board yet are never removed.
export function getOrphanImageGraceHours(): number {
  return positiveIntEnv("ORPHAN_IMAGE_GRACE_HOURS", 24);
}

// Production email provider configuration (Resend HTTPS API).
export function getEmailConfig(): { apiKey: string; from: string } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  return apiKey && from ? { apiKey, from } : null;
}

const PLACEHOLDER_SECRET_PATTERNS = [
  "replace-with",
  "changeme",
  "your-secret",
  "example-secret",
  "dev-secret",
];

// Validates BETTER_AUTH_SECRET in production without ever echoing or logging it.
// Development and test environments remain usable with existing local setup.
export function validateBetterAuthSecret(
  env: Record<string, string | undefined> = process.env
): string | undefined {
  const secret = env.BETTER_AUTH_SECRET?.trim();
  if (env.NODE_ENV !== "production") return secret;

  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET must be set in production.");
  }
  if (secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be at least 32 characters in production.");
  }
  const lower = secret.toLowerCase();
  if (
    lower === "secret" ||
    PLACEHOLDER_SECRET_PATTERNS.some((pattern) => lower.includes(pattern))
  ) {
    throw new Error(
      "BETTER_AUTH_SECRET must not use a placeholder value in production."
    );
  }
  return secret;
}
