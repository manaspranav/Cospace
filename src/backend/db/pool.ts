import "@/backend/security/server-only";
import type { EventEmitter } from "node:events";
import { Pool, type PoolConfig } from "pg";
import { isProduction } from "@/backend/config/env";
import { buildPoolConfig } from "@/backend/db/pool-config.mjs";
import { redactServerError } from "@/backend/db/redact.mjs";

export { buildPoolConfig };

export function createPool(config: PoolConfig = buildPoolConfig()): Pool {
  const created = new Pool(config);

  // Route handlers, Better Auth and Next.js all log error objects, so row
  // values are removed as they arrive, before `pg` rejects the query.
  created.on("connect", (client) => {
    const { connection } = client as unknown as { connection: EventEmitter };
    connection.prependListener("errorMessage", redactServerError);
  });

  // Without a listener, a dropped idle connection stops the process and Node
  // prints the whole client, including the database user, host and cancel key.
  // Never log the error object here: `pg` attaches that client to it.
  created.on("error", (error: Error & { code?: string }) => {
    console.error("[db] idle connection failed", { code: error.code ?? "unknown" });
  });

  return created;
}

const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool = globalForPg.pgPool ?? createPool();

if (!isProduction()) {
  globalForPg.pgPool = pool;
}
