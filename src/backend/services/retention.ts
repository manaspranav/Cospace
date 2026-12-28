import {
  getBoardDeletionRetentionDays,
  getOrphanImageGraceHours,
} from "@/backend/config/env";
import { pool } from "@/backend/db/pool";
import { deleteImageFile } from "@/backend/services/storage";

export type RetentionResult = {
  deletedRecords: number;
  retentionDays: number;
};

export type OrphanCleanupResult = {
  checked: number;
  removed: number;
  failed: number;
  graceHours: number;
};

// Removes board deletion recovery records strictly older than `retentionDays`.
// Recent records within the recovery window are never touched. Safe to run repeatedly.
export async function pruneBoardDeletions(
  retentionDays = getBoardDeletionRetentionDays()
): Promise<RetentionResult> {
  if (!Number.isSafeInteger(retentionDays) || retentionDays < 1) {
    throw new Error("retentionDays must be a positive integer.");
  }

  const { rowCount } = await pool.query(
    `DELETE FROM board_deletion
     WHERE deleted_at < now() - make_interval(days => $1)`,
    [retentionDays]
  );

  return {
    deletedRecords: rowCount ?? 0,
    retentionDays,
  };
}

// Deletes tracked whiteboard images older than `graceHours` that are referenced
// by NEITHER the active `board.elements` NOR any surviving `board_deletion` row.
// Re-verifies inside a transaction locking the workspace row so a concurrent
// board save or restore cannot lose its image.
export async function cleanupOrphanBoardImages(
  graceHours = getOrphanImageGraceHours()
): Promise<OrphanCleanupResult> {
  if (!Number.isSafeInteger(graceHours) || graceHours < 0) {
    throw new Error("graceHours must be a non-negative integer.");
  }

  const { rows: candidates } = await pool.query<{
    workspaceId: string;
    imageId: string;
  }>(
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

  let removed = 0;
  let failed = 0;

  for (const candidate of candidates) {
    const client = await pool.connect();
    let shouldUnlink = false;
    try {
      await client.query("BEGIN");
      const lock = await client.query(
        "SELECT 1 FROM workspace WHERE id = $1 FOR UPDATE",
        [candidate.workspaceId]
      );
      if (lock.rowCount === 0) {
        await client.query("ROLLBACK");
        continue;
      }

      const deleted = await client.query(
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
           )
         RETURNING bi.image_id`,
        [candidate.workspaceId, candidate.imageId, graceHours]
      );

      if (deleted.rowCount === 1) {
        await client.query("COMMIT");
        shouldUnlink = true;
      } else {
        await client.query("ROLLBACK");
      }
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      failed++;
      console.error("[retention] failed to remove orphan board_image row", candidate, error);
    } finally {
      client.release();
    }

    if (shouldUnlink) {
      const ok = await deleteImageFile(candidate.workspaceId, candidate.imageId);
      if (ok) {
        removed++;
      } else {
        failed++;
      }
    }
  }

  return {
    checked: candidates.length,
    removed,
    failed,
    graceHours,
  };
}
