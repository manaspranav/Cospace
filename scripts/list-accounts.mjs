import pg from "pg";
import { run, scriptDbConfig } from "./lib/db.mjs";

await run(async () => {
  const client = new pg.Client(scriptDbConfig());
  await client.connect();
  try {
    const result = await client.query(
      'SELECT COUNT(*)::int AS accounts, COUNT("password")::int AS accounts_with_password FROM "account"'
    );
    console.log(JSON.stringify(result.rows[0]));
  } finally {
    await client.end();
  }
});
