import { Pool } from "pg";
import { getDatabaseUrl, isProduction } from "@/backend/config/env";

const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ??
  new Pool({ connectionString: getDatabaseUrl() });

if (!isProduction()) {
  globalForPg.pgPool = pool;
}
