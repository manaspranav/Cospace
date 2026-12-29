// Scheduled retention & orphan-image cleanup CLI.
// Run daily via cron / Render Cron / GitHub Actions / Windows Task Scheduler:
//   node scripts/cleanup-retention.mjs
// Options:
//   --dry-run   Report counts without deleting any rows or files.
//   --test      Use DATABASE_URL_TEST instead of DATABASE_URL.

import { unlink } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { describeError, run, scriptDbConfig } from "./lib/db.mjs";

const dryRun = process.argv.includes("--dry-run");
const useTestDb = process.argv.includes("--test");
function positiveIntEnv(name, fallback) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const retentionDays = positiveIntEnv("BOARD_DELETION_RETENTION_DAYS", 90);
const graceHours = positiveIntEnv("ORPHAN_IMAGE_GRACE_HOURS", 24);
const uploadsRoot = path.resolve(process.cwd(), "uploads");
const ROOM_ID = /^[a-f0-9]{12}$/;
const IMAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|gif|webp)$/;

function resolveImagePath(roomId, imageId) {
  if (!ROOM_ID.test(roomId) || !IMAGE_ID.test(imageId)) return null;
  const roomDir = path.resolve(uploadsRoot, roomId);
  if (!roomDir.startsWith(`${uploadsRoot}${path.sep}`)) return null;
  const target = path.resolve(roomDir, imageId);
  return target.startsWith(`${roomDir}${path.sep}`) ? target : null;
}

await run(async () => {
  const pool = new pg.Pool(scriptDbConfig({ useTestDb, longRunning: true }));
  // Without this, a dropped idle connection prints the whole client object.
  pool.on("error", (error) => console.error("[cleanup] idle connection failed", describeError(error)));

  try {
    // 1. Prune expired board_deletion recovery rows.
    if (dryRun) {
      const { rows } = await pool.query(
        `SELECT count(*)::int AS count
         FROM board_deletion
         WHERE deleted_at < now() - make_interval(days => $1)`,
        [retentionDays]
      );
      console.log(`[dry-run] board_deletion rows older than ${retentionDays}d: ${rows[0].count}`);
    } else {
      const { rowCount } = await pool.query(
        `DELETE FROM board_deletion
         WHERE deleted_at < now() - make_interval(days => $1)`,
        [retentionDays]
      );
      console.log(`Pruned ${rowCount ?? 0} board_deletion row(s) older than ${retentionDays}d.`);
    }

    // 2. Find & remove unreferenced tracked board_image rows older than graceHours.
    const { rows: orphans } = await pool.query(
      `SELECT bi.workspace_id AS "workspaceId", bi.image_id AS "imageId"
       FROM board_image bi
       WHERE bi.created_at < now() - make_interval(hours => $1)
         AND NOT EXISTS (
           SELECT 1
           FROM board b,
                jsonb_array_elements(b.elements) AS el
           WHERE b.workspace_id = bi.workspace_id
             AND el->>'type' = 'image'
             AND el->>'imageId' = bi.image_id
         )
         AND NOT EXISTS (
           SELECT 1
           FROM board_deletion bd
           WHERE bd.workspace_id = bi.workspace_id
             AND bd.element->>'type' = 'image'
             AND bd.element->>'imageId' = bi.image_id
         )
       ORDER BY bi.created_at ASC
       LIMIT 500`,
      [graceHours]
    );

    if (dryRun) {
      console.log(`[dry-run] orphan board_image rows older than ${graceHours}h: ${orphans.length}`);
    } else {
      let removed = 0;
      let failed = 0;

      for (const orphan of orphans) {
        const client = await pool.connect();
        let deletedRow = false;
        try {
          await client.query("BEGIN");
          const lock = await client.query(
            "SELECT 1 FROM workspace WHERE id = $1 FOR UPDATE",
            [orphan.workspaceId]
          );
          if (lock.rowCount === 0) {
            await client.query("ROLLBACK");
            continue;
          }
          const del = await client.query(
            `DELETE FROM board_image bi
             WHERE bi.workspace_id = $1
               AND bi.image_id = $2
               AND bi.created_at < now() - make_interval(hours => $3)
               AND NOT EXISTS (
                 SELECT 1
                 FROM board b,
                      jsonb_array_elements(b.elements) AS el
                 WHERE b.workspace_id = bi.workspace_id
                   AND el->>'type' = 'image'
                   AND el->>'imageId' = bi.image_id
               )
               AND NOT EXISTS (
                 SELECT 1
                 FROM board_deletion bd
                 WHERE bd.workspace_id = bi.workspace_id
                   AND bd.element->>'type' = 'image'
                   AND bd.element->>'imageId' = bi.image_id
               )`,
            [orphan.workspaceId, orphan.imageId, graceHours]
          );
          if (del.rowCount === 1) {
            await client.query("COMMIT");
            deletedRow = true;
          } else {
            await client.query("ROLLBACK");
          }
        } catch (err) {
          await client.query("ROLLBACK").catch(() => {});
          failed++;
          console.error("[cleanup] db delete failed", orphan, describeError(err));
        } finally {
          client.release();
        }

        if (deletedRow) {
          const filePath = resolveImagePath(orphan.workspaceId, orphan.imageId);
          if (!filePath) {
            failed++;
            console.error("[cleanup] invalid image path", orphan);
            continue;
          }
          try {
            await unlink(filePath);
            removed++;
          } catch (err) {
            if (err.code === "ENOENT") removed++;
            else {
              failed++;
              console.error("[cleanup] file unlink failed", orphan, describeError(err));
            }
          }
        }
      }
      console.log(`Orphan images: checked=${orphans.length}, removed=${removed}, failed=${failed}.`);
      if (failed > 0) process.exitCode = 1;
    }
  } finally {
    await pool.end();
  }
});
