import pg from "pg";
import { run, scriptDbConfig } from "./lib/db.mjs";

await run(async () => {
  const client = new pg.Client(scriptDbConfig());
  await client.connect();
  try {
    const result = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
    );
    console.log(result.rows);
  } finally {
    await client.end();
  }
});
