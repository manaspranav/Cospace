import "@/backend/security/server-only";

// Production database TLS rules, shared by the pool and the startup validator.
// Error messages never include the connection string or any of its values.

type EnvMap = Record<string, string | undefined>;

// `pg` lets these URL parameters replace the `ssl` option passed to the pool.
const URL_TLS_PARAMS = [
  "ssl",
  "sslmode",
  "sslrootcert",
  "sslcert",
  "sslkey",
  "sslnegotiation",
  "uselibpqcompat",
];
const SECURE_URL_SSL_MODES = new Set(["require", "verify-ca", "verify-full"]);

function parseUrl(raw: string | undefined): URL | null {
  try {
    return raw ? new URL(raw) : null;
  } catch {
    return null;
  }
}

export function findInsecureDatabaseTls(env: EnvMap): string[] {
  const errors: string[] = [];

  if (env.DATABASE_SSL_MODE?.trim().toLowerCase() === "disable") {
    errors.push("DATABASE_SSL_MODE=disable is not allowed in production.");
  }

  const raw = env.DATABASE_URL?.trim();
  if (!raw) return errors;

  const url = parseUrl(raw);
  if (!url) {
    // Fail closed: TLS parameters cannot be checked in a URL we cannot read.
    errors.push("DATABASE_URL must be a valid PostgreSQL connection URL.");
    return errors;
  }

  const values = (name: string) => url.searchParams.getAll(name).map((v) => v.toLowerCase());
  if (values("sslmode").some((mode) => !SECURE_URL_SSL_MODES.has(mode))) {
    errors.push("DATABASE_URL sslmode must be require, verify-ca or verify-full in production.");
  }
  if (values("ssl").some((value) => value !== "true" && value !== "1")) {
    errors.push("DATABASE_URL must not disable or weaken TLS with the ssl parameter.");
  }
  return errors;
}

// Removes TLS parameters from the URL so they cannot override the pool's `ssl`
// option, and returns the ones that still need to be applied.
export function separateUrlTls(connectionString: string | undefined): {
  connectionString: string | undefined;
  files: { ca?: string; cert?: string; key?: string };
  sslnegotiation?: "postgres" | "direct";
} {
  const url = parseUrl(connectionString?.trim());
  if (!url || !URL_TLS_PARAMS.some((name) => url.searchParams.has(name))) {
    return { connectionString, files: {} };
  }

  const last = (name: string) => url.searchParams.getAll(name).at(-1) || undefined;
  const files = {
    ca: last("sslrootcert"),
    cert: last("sslcert"),
    key: last("sslkey"),
  };
  const sslnegotiation = last("sslnegotiation") as "postgres" | "direct" | undefined;
  for (const name of URL_TLS_PARAMS) url.searchParams.delete(name);

  return { connectionString: url.toString(), files, sslnegotiation };
}
