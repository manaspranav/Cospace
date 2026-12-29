import "@/backend/security/server-only";
import { resolveProxyIpConfig } from "@/backend/config/proxy";
import { findInsecureDatabaseTls, isLocalDatabase, isLocalHostname, isLoopbackHost } from "@/backend/db/pool-config.mjs";

// Server-only environment configuration helpers.
// Read dynamically via functions so tests and deployments can override values at runtime.

type EnvMap = Record<string, string | undefined>;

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
  "your-google-client",
  "your-livekit",
  "your-verified-domain",
];

function isPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    lower === "secret" ||
    PLACEHOLDER_SECRET_PATTERNS.some((pattern) => lower.includes(pattern))
  );
}

const POSITIVE_INT_PATTERN = /^[1-9][0-9]*$/;
const POSITIVE_INT_VARS = [
  "MAX_WORKSPACE_CHAT_FILE_BYTES",
  "MAX_WORKSPACE_IMAGE_BYTES",
  "BOARD_DELETION_RETENTION_DAYS",
  "ORPHAN_IMAGE_GRACE_HOURS",
  "DATABASE_POOL_MAX",
  "DATABASE_CONNECT_TIMEOUT_MS",
  "DATABASE_IDLE_TIMEOUT_MS",
  "DATABASE_STATEMENT_TIMEOUT_MS",
] as const;

const VALID_SSL_MODES = new Set(["require", "verify-full", "disable"]);

// Validates BETTER_AUTH_SECRET in production without ever echoing or logging it.
// Development and test environments remain usable with existing local setup.
export function validateBetterAuthSecret(
  env: EnvMap = process.env
): string | undefined {
  const secret = env.BETTER_AUTH_SECRET?.trim();
  if (env.NODE_ENV !== "production") return secret;

  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET must be set in production.");
  }
  if (secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be at least 32 characters in production.");
  }
  if (isPlaceholder(secret)) {
    throw new Error(
      "BETTER_AUTH_SECRET must not use a placeholder value in production."
    );
  }
  return secret;
}

// Centralized production environment validator (Audit L8).
// Reuses validateBetterAuthSecret() and resolveProxyIpConfig().
// Never logs or includes secret values in thrown error messages.
export function validateProductionEnv(env: EnvMap = process.env): void {
  if (env.NODE_ENV !== "production") return;

  const errors: string[] = [];

  // 1. DATABASE_URL
  const dbUrl = env.DATABASE_URL?.trim();
  if (!dbUrl) {
    errors.push("DATABASE_URL must be set in production.");
  } else {
    try {
      const parsed = new URL(dbUrl);
      if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
        errors.push("DATABASE_URL must use postgres:// or postgresql://.");
      } else if (
        /\s/.test(dbUrl) ||
        // `pg` re-encodes the whole string when it matches this, and then reads
        // it differently from `new URL`. It sees the untrimmed value.
        / |%[^a-f0-9]|%[a-f0-9][^a-f0-9]/i.test(env.DATABASE_URL ?? "") ||
        !/^postgres(ql)?:\/\//i.test(dbUrl)
      ) {
        errors.push("DATABASE_URL must be a valid PostgreSQL connection URL.");
      } else {
        const hosts = parsed.searchParams.getAll("host");
        // Throws on bad percent-encoding, which the catch below reports.
        const authority = decodeURIComponent(parsed.hostname);
        if (hosts.length > 1 || [authority, ...hosts].some((host) => host.includes(","))) {
          errors.push("DATABASE_URL must name a single database host in production.");
        } else {
          // `pg` uses a `host` parameter in place of the URL's host, so check only that one.
          const effective = hosts[0] ? `postgresql:///?host=${encodeURIComponent(hosts[0])}` : dbUrl;
          const host = hosts[0] || authority || env.PGHOST || "localhost";
          if (isLocalDatabase(effective, env) || isLoopbackHost(host)) {
            errors.push("DATABASE_URL must not point to localhost in production.");
          }
        }
      }
    } catch {
      errors.push("DATABASE_URL must be a valid PostgreSQL connection URL.");
    }
  }

  // 2. Database TLS (DATABASE_SSL_MODE and TLS parameters in DATABASE_URL)
  const sslMode = env.DATABASE_SSL_MODE?.trim().toLowerCase();
  if (sslMode && !VALID_SSL_MODES.has(sslMode)) {
    errors.push("DATABASE_SSL_MODE must be one of: verify-full, require.");
  }
  // An unparseable DATABASE_URL is already reported above.
  for (const message of findInsecureDatabaseTls(env)) {
    if (!errors.includes(message)) errors.push(message);
  }

  // 3. BETTER_AUTH_URL (must be HTTPS and non-local in production)
  const appUrl = env.BETTER_AUTH_URL?.trim();
  if (!appUrl) {
    errors.push("BETTER_AUTH_URL must be set in production.");
  } else {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol !== "https:") {
        errors.push("BETTER_AUTH_URL must use https:// in production.");
      } else if (isLocalHostname(parsed.hostname)) {
        errors.push("BETTER_AUTH_URL must not point to localhost in production.");
      }
    } catch {
      errors.push("BETTER_AUTH_URL must be a valid URL.");
    }
  }

  // 4. BETTER_AUTH_SECRET (reuse existing validator)
  try {
    validateBetterAuthSecret(env);
  } catch (error) {
    errors.push((error as Error).message);
  }

  // 5. Google OAuth pair
  const googleId = env.GOOGLE_CLIENT_ID?.trim();
  const googleSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!googleId || !googleSecret) {
    errors.push("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must both be set in production.");
  } else if (isPlaceholder(googleId) || isPlaceholder(googleSecret)) {
    errors.push("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must not use placeholder values.");
  }

  // 6. Resend email delivery pair
  const resendKey = env.RESEND_API_KEY?.trim();
  const emailFrom = env.EMAIL_FROM?.trim();
  if (!resendKey || !emailFrom) {
    errors.push("RESEND_API_KEY and EMAIL_FROM must both be set in production.");
  } else if (isPlaceholder(resendKey) || isPlaceholder(emailFrom)) {
    errors.push("RESEND_API_KEY and EMAIL_FROM must not use placeholder values.");
  }

  // 7. LiveKit trio (all-or-none; reject insecure ws:// or localhost in production)
  const lkUrl = env.LIVEKIT_URL?.trim();
  const lkKey = env.LIVEKIT_API_KEY?.trim();
  const lkSecret = env.LIVEKIT_API_SECRET?.trim();
  const lkCount = [lkUrl, lkKey, lkSecret].filter(Boolean).length;
  if (lkCount > 0 && lkCount < 3) {
    errors.push(
      "LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET must all be set together (or all omitted)."
    );
  } else if (lkCount === 3) {
    try {
      const parsed = new URL(lkUrl!);
      if (parsed.protocol !== "wss:" && parsed.protocol !== "https:") {
        errors.push("LIVEKIT_URL must use wss:// or https:// in production.");
      } else if (isLocalHostname(parsed.hostname)) {
        errors.push("LIVEKIT_URL must not point to localhost in production.");
      }
    } catch {
      errors.push("LIVEKIT_URL must be a valid URL.");
    }
    if (isPlaceholder(lkKey!) || isPlaceholder(lkSecret!)) {
      errors.push("LIVEKIT_API_KEY and LIVEKIT_API_SECRET must not use placeholder values.");
    }
  }

  // 8. Trusted reverse-proxy settings (reuse existing validator)
  // Required: without it, all visitors would share the same login rate limit.
  try {
    if (resolveProxyIpConfig(env).mode === "fail-closed") {
      errors.push("TRUSTED_IP_HEADER must be set in production (see docs/SECURITY.md).");
    }
  } catch (error) {
    errors.push((error as Error).message);
  }

  // 9. Positive integer quota, retention, and pool overrides
  for (const name of POSITIVE_INT_VARS) {
    const raw = env[name]?.trim();
    if (!raw) continue;
    const parsed = Number(raw);
    if (!POSITIVE_INT_PATTERN.test(raw) || !Number.isSafeInteger(parsed)) {
      errors.push(`${name} must be a positive integer.`);
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid production environment configuration:\n- ${errors.join("\n- ")}`
    );
  }
}
