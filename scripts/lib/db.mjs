// Connection settings and error output shared by every database script.
import { buildPoolConfig, isLocalDatabase } from "../../src/backend/db/pool-config.mjs";
import { redactMessage } from "../../src/backend/db/redact.mjs";

// Production TLS rules apply when NODE_ENV=production and whenever the database
// is not on this machine, because scripts are often run without NODE_ENV.
/** @param {{ useTestDb?: boolean, longRunning?: boolean, env?: Record<string, string | undefined> }} [options] */
export function scriptDbConfig({ useTestDb = false, longRunning = false, env = process.env } = {}) {
  const name = useTestDb ? "DATABASE_URL_TEST" : "DATABASE_URL";
  const url = env[name];
  if (!url) throw new Error(`${name} is not set.`);

  const production = env.NODE_ENV === "production" || !isLocalDatabase(url, env);
  const config = buildPoolConfig({
    ...env,
    DATABASE_URL: url,
    NODE_ENV: production ? "production" : "development",
  });
  // Migrations and cleanup may run longer than a web request is allowed to.
  if (longRunning) delete config.statement_timeout;
  return config;
}

// Database errors carry row values in fields such as `detail`, so print only
// the code and message, with quoted values removed from the message.
export function describeError(error) {
  return [error?.code, redactMessage(error?.message ?? "Unknown error")].filter(Boolean).join(": ");
}

export async function run(main) {
  try {
    await main();
  } catch (error) {
    console.error(`Failed: ${describeError(error)}`);
    process.exitCode = 1;
  }
}
