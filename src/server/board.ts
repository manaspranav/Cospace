import { pool } from "@/lib/db";

export type Board = {
  elements: unknown[];
  version: number;
};

// A room's drawing. Version 0 means nothing has been saved yet.
// The caller must already have checked membership.
export async function loadBoard(workspaceId: string): Promise<Board> {
  const { rows } = await pool.query(
    "SELECT elements, version FROM board WHERE workspace_id = $1",
    [workspaceId]
  );
  return rows[0] ?? { elements: [], version: 0 };
}

// Saves only if nobody else has saved since `baseVersion` was loaded.
// Returns the new version, or null if the caller's copy is out of date.
export async function saveBoard(
  workspaceId: string,
  elements: unknown[],
  baseVersion: number
): Promise<number | null> {
  // Sent as text: pg would otherwise turn a JavaScript array into a SQL array.
  const json = JSON.stringify(elements);

  const { rows } =
    baseVersion === 0
      ? await pool.query(
          `INSERT INTO board (workspace_id, elements)
           VALUES ($1, $2::jsonb)
           ON CONFLICT (workspace_id) DO NOTHING
           RETURNING version`,
          [workspaceId, json]
        )
      : await pool.query(
          `UPDATE board
           SET elements = $2::jsonb, version = version + 1, updated_at = now()
           WHERE workspace_id = $1 AND version = $3
           RETURNING version`,
          [workspaceId, json, baseVersion]
        );

  return rows[0]?.version ?? null;
}