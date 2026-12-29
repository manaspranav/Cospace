import pg from "pg";
import { run, scriptDbConfig } from "./lib/db.mjs";

// Prints account statuses only: never names or email addresses.
await run(async () => {
  const client = new pg.Client(scriptDbConfig());
  await client.connect();
  try {
    const { rows } = await client.query(
      'SELECT id, "emailVerified", "createdAt" FROM "user" ORDER BY "createdAt"'
    );
    const verified = rows.filter((row) => row.emailVerified).length;
    console.log(`Users: ${rows.length} (verified: ${verified}, unverified: ${rows.length - verified})`);
    console.table(rows);
  } finally {
    await client.end();
  }
});
