// @ts-check
// Database connection and TLS rules, shared by the app (pool.ts), the startup
// validator (config/env.ts) and the CLI scripts (scripts/lib/db.mjs). Plain
// JavaScript so that `node` can run it directly. It holds no secrets.
// Error messages never include the connection string or any of its values.
import { readFileSync } from "node:fs";
import { BlockList, isIP } from "node:net";
import "../security/server-only.mjs";

/** @typedef {Record<string, string | undefined>} EnvMap */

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

/** @param {string | undefined} raw */
function parseUrl(raw) {
  try {
    return raw ? new URL(raw) : null;
  } catch {
    return null;
  }
}

/** @param {string} hostname */
export function isLocalHostname(hostname) {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".localhost")
  );
}

const LOOPBACK = new BlockList();
LOOPBACK.addSubnet("127.0.0.0", 8, "ipv4");
LOOPBACK.addAddress("0.0.0.0", "ipv4");
LOOPBACK.addAddress("::1", "ipv6");
LOOPBACK.addAddress("::", "ipv6");

// Also catches other spellings of a loopback address (127.1, 2130706433,
// ::ffff:127.0.0.1, localhost.). Only for rejecting a host: isLocalDatabase,
// which can relax TLS, deliberately stays stricter.
/** @param {string} host */
export function isLoopbackHost(host) {
  const bare = host.replace(/^\[|\]$/g, "");
  let name;
  try {
    // An http: URL normalizes addresses the way the resolver reads them.
    name = new URL(`http://${bare.includes(":") ? `[${bare.replace(/%.*$/, "")}]` : bare}`).hostname;
  } catch {
    return false;
  }
  name = name.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  const family = isIP(name);
  return family ? LOOPBACK.check(name, family === 6 ? "ipv6" : "ipv4") : isLocalHostname(name);
}

// Whether `pg` would connect to this machine. Every host the string names must
// be local. Anything malformed or ambiguous counts as remote.
/** @param {string} connectionString @param {EnvMap} [env] */
export function isLocalDatabase(connectionString, env = process.env) {
  // `pg` rewrites strings containing spaces, so what it connects to can differ
  // from what `new URL` reads here.
  if (/\s/.test(connectionString)) return false;
  if (!/^(?:(?:postgres|postgresql):\/\/|socket:\/)/i.test(connectionString)) return false;

  const url = parseUrl(connectionString);
  if (!url) return false;

  const params = url.searchParams.getAll("host");
  // Repeated `host` parameters are ambiguous, even when they agree.
  if (params.length > 1) return false;

  let authority;
  try {
    authority = decodeURIComponent(url.hostname);
  } catch {
    return false;
  }

  // For socket: URLs `pg` uses the path and ignores any host.
  if (url.protocol === "socket:") {
    return !authority && params.length === 0 && url.pathname.startsWith("/");
  }

  const named = [params[0], authority].filter((host) => !!host);
  const hosts = named.length > 0 ? named : [env.PGHOST || "localhost"];
  return hosts.every((host) => String(host).startsWith("/") || isLocalHostname(String(host)));
}

/** @param {EnvMap} env @returns {string[]} */
export function findInsecureDatabaseTls(env) {
  /** @type {string[]} */
  const errors = [];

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

  const values = (/** @type {string} */ name) => url.searchParams.getAll(name).map((v) => v.toLowerCase());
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
/**
 * @param {string | undefined} connectionString
 * @returns {{
 *   connectionString: string | undefined,
 *   files: { ca?: string, cert?: string, key?: string },
 *   sslnegotiation?: "postgres" | "direct",
 * }}
 */
function separateUrlTls(connectionString) {
  const url = parseUrl(connectionString?.trim());
  if (!url || !URL_TLS_PARAMS.some((name) => url.searchParams.has(name))) {
    return { connectionString, files: {} };
  }

  const last = (/** @type {string} */ name) => url.searchParams.getAll(name).at(-1) || undefined;
  const files = {
    ca: last("sslrootcert"),
    cert: last("sslcert"),
    key: last("sslkey"),
  };
  const sslnegotiation = /** @type {"postgres" | "direct" | undefined} */ (last("sslnegotiation"));
  for (const name of URL_TLS_PARAMS) url.searchParams.delete(name);

  return { connectionString: url.toString(), files, sslnegotiation };
}

/** @param {string | undefined} raw @param {number} fallback */
function positiveIntOr(raw, fallback) {
  if (!raw) return fallback;
  const parsed = Number(raw.trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

// Production TLS always verifies the certificate and host name. TLS settings in
// DATABASE_URL are checked, then removed so they cannot override that.
// DATABASE_CA_CERT (PEM text) takes precedence over an sslrootcert file.
/** @param {EnvMap} env */
function productionTls(env) {
  const errors = findInsecureDatabaseTls(env);
  if (errors.length > 0) {
    throw new Error(`Insecure database TLS configuration:\n- ${errors.join("\n- ")}`);
  }

  const { connectionString, files, sslnegotiation } = separateUrlTls(env.DATABASE_URL);
  const read = (/** @type {string | undefined} */ file) => (file ? readFileSync(file, "utf8") : undefined);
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
/** @param {EnvMap} [env] @returns {import("pg").PoolConfig} */
export function buildPoolConfig(env = process.env) {
  const prod = env.NODE_ENV === "production";
  const sslMode = env.DATABASE_SSL_MODE?.trim().toLowerCase();
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim();

  /** @type {import("pg").PoolConfig["ssl"]} */
  let ssl;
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
