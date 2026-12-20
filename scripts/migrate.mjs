import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const markBaseline = process.argv.includes("--baseline");
const useTestDb = process.argv.includes("--test");
const connectionString = useTestDb
  ? process.env.DATABASE_URL_TEST
  : process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(useTestDb ? "DATABASE_URL_TEST is not set." : "DATABASE_URL is not set.");
}

const client = new pg.Client({ connectionString });
await client.connect();

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const result = await client.query("SELECT name FROM schema_migrations");
  const applied = new Set(result.rows.map((row) => row.name));
  const files = (await readdir("migrations")).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;

    const skipSql = markBaseline && file === "001_baseline.sql";

    await client.query("BEGIN");
    try {
      if (!skipSql) {
        await client.query(await readFile(`migrations/${file}`, "utf8"));
      }
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(skipSql ? "Marked as applied:" : "Applied:", file);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  console.log("Database is up to date.");
} finally {
  await client.end();
}