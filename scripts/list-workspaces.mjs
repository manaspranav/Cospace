import pg from "pg";
import { run, scriptDbConfig } from "./lib/db.mjs";

// Prints IDs, statuses and member counts only: never workspace names or content.
await run(async () => {
  const client = new pg.Client(scriptDbConfig());
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT w.id, w.visibility,
              CASE WHEN w.archived_at IS NULL THEN 'active' ELSE 'archived' END AS status,
              count(m.user_id)::int AS members,
              w.created_at AS "createdAt"
       FROM workspace w
       LEFT JOIN workspace_member m ON m.workspace_id = w.id
       GROUP BY w.id
       ORDER BY w.created_at`
    );
    const archived = rows.filter((row) => row.status === "archived").length;
    console.log(`Workspaces: ${rows.length} (active: ${rows.length - archived}, archived: ${archived})`);
    console.table(rows);
  } finally {
    await client.end();
  }
});
