import pg from "pg";
import { run, scriptDbConfig } from "./lib/db.mjs";

await run(async () => {
  const client = new pg.Client(scriptDbConfig());
  await client.connect();
  try {
    const result = await client.query("SELECT current_user, current_database(), now()");
    console.log("Connected!", result.rows[0]);
  } finally {
    await client.end();
  }
});
