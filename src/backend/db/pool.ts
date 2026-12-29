import "@/backend/security/server-only";
import { Pool, type PoolConfig } from "pg";
import { isProduction } from "@/backend/config/env";

type EnvMap = Record<string, string | undefined>;

function positiveIntOr(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw.trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

// Builds a hardened PostgreSQL PoolConfig (Audit L9).
// - In production, enforces TLS with certificate verification by default
//   (`rejectUnauthorized: true`), supporting an optional custom CA certificate
//   via DATABASE_CA_CERT (PEM text). Never disables certificate verification.
// - Applies explicit pool size and connection/idle/statement timeouts so hung
//   queries cannot exhaust database connections.
export function buildPoolConfig(env: EnvMap = process.env): PoolConfig {
  const prod = env.NODE_ENV === "production";
  const sslMode = env.DATABASE_SSL_MODE?.trim().toLowerCase();
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim();

  let ssl: PoolConfig["ssl"];
  if (sslMode === "disable") {
    ssl = undefined;
  } else if (prod || sslMode === "require" || sslMode === "verify-full") {
    ssl = ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true };
  }

  return {
    connectionString: env.DATABASE_URL,
    max: positiveIntOr(env.DATABASE_POOL_MAX, prod ? 20 : 10),
    connectionTimeoutMillis: positiveIntOr(env.DATABASE_CONNECT_TIMEOUT_MS, 10_000),
    idleTimeoutMillis: positiveIntOr(env.DATABASE_IDLE_TIMEOUT_MS, 30_000),
    statement_timeout: positiveIntOr(env.DATABASE_STATEMENT_TIMEOUT_MS, 30_000),
    ...(ssl !== undefined ? { ssl } : {}),
  };
}

const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool = globalForPg.pgPool ?? new Pool(buildPoolConfig());

if (!isProduction()) {
  globalForPg.pgPool = pool;
}
