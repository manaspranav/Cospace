import "@/backend/security/server-only";
import { readFileSync } from "node:fs";
import { Pool, type PoolConfig } from "pg";
import { isProduction } from "@/backend/config/env";
import { findInsecureDatabaseTls, separateUrlTls } from "@/backend/db/tls";

type EnvMap = Record<string, string | undefined>;

function positiveIntOr(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw.trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

// Production TLS always verifies the certificate and host name. TLS settings in
// DATABASE_URL are checked, then removed so they cannot override that.
// DATABASE_CA_CERT (PEM text) takes precedence over an sslrootcert file.
function productionTls(env: EnvMap) {
  const errors = findInsecureDatabaseTls(env);
  if (errors.length > 0) {
    throw new Error(`Insecure database TLS configuration:\n- ${errors.join("\n- ")}`);
  }

  const { connectionString, files, sslnegotiation } = separateUrlTls(env.DATABASE_URL);
  const read = (file: string | undefined) => (file ? readFileSync(file, "utf8") : undefined);
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim() || read(files.ca);
  const cert = read(files.cert);
  const key = read(files.key);

  return {
    connectionString,
    ssl: {
      rejectUnauthorized: true,
      ...(ca && { ca }),
      ...(cert && { cert }),
      ...(key && { key }),
    },
    ...(sslnegotiation && { sslnegotiation }),
  };
}

// Builds a hardened PostgreSQL PoolConfig (Audit L9).
// - In production, TLS with certificate verification is mandatory.
// - Outside production, TLS is used only when DATABASE_SSL_MODE asks for it.
// - Applies explicit pool size and connection/idle/statement timeouts so hung
//   queries cannot exhaust database connections.
export function buildPoolConfig(env: EnvMap = process.env): PoolConfig {
  const prod = env.NODE_ENV === "production";
  const sslMode = env.DATABASE_SSL_MODE?.trim().toLowerCase();
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim();

  let ssl: PoolConfig["ssl"];
  if (sslMode === "require" || sslMode === "verify-full") {
    ssl = ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true };
  }

  return {
    connectionString: env.DATABASE_URL,
    ...(ssl !== undefined ? { ssl } : {}),
    ...(prod ? productionTls(env) : {}),
    max: positiveIntOr(env.DATABASE_POOL_MAX, prod ? 20 : 10),
    connectionTimeoutMillis: positiveIntOr(env.DATABASE_CONNECT_TIMEOUT_MS, 10_000),
    idleTimeoutMillis: positiveIntOr(env.DATABASE_IDLE_TIMEOUT_MS, 30_000),
    statement_timeout: positiveIntOr(env.DATABASE_STATEMENT_TIMEOUT_MS, 30_000),
  };
}

const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool = globalForPg.pgPool ?? new Pool(buildPoolConfig());

if (!isProduction()) {
  globalForPg.pgPool = pool;
}
