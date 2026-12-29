import { stampEditors, type Editors } from "@/backend/services/board-editors";
import { pool } from "@/backend/db/pool";

export type Board = {
  elements: unknown[];
  version: number;
  background?: string; // missing means the usual dots
  editors?: Editors; // missing means nothing has a name yet
};

// Resolves live display names and owner identity for editor entries that carry
// a stable userId, while preserving legacy name-only entries untouched.
async function resolveEditors(workspaceId: string, rawEditors: Editors): Promise<Editors> {
  const entries = Object.entries(rawEditors);
  if (entries.length === 0) return {};

  const userIds = [
    ...new Set(
      entries
        .map(([, entry]) => entry.userId)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    ),
  ];

  if (userIds.length === 0) return rawEditors;

  const [wsRes, usersRes] = await Promise.all([
    pool.query<{ owner_id: string }>("SELECT owner_id FROM workspace WHERE id = $1", [
      workspaceId,
    ]),
    pool.query<{ id: string; name: string }>(
      `SELECT id, name FROM "user" WHERE id = ANY($1::text[])`,
      [userIds]
    ),
  ]);

  const ownerId = wsRes.rows[0]?.owner_id;
  const namesById = new Map(usersRes.rows.map((u) => [u.id, u.name]));

  return Object.fromEntries(
    entries.map(([elementId, entry]) => {
      if (!entry.userId) return [elementId, entry];
      return [
        elementId,
        {
          userId: entry.userId,
          name: namesById.get(entry.userId) ?? entry.name,
          at: entry.at,
          ...(ownerId ? { isOwner: entry.userId === ownerId } : {}),
        },
      ];
    })
  );
}

// A room's drawing. Version 0 means nothing has been saved yet.
// The caller must already have checked membership.
export async function loadBoard(workspaceId: string): Promise<Board> {
  const { rows } = await pool.query(
    "SELECT elements, version, background, editors FROM board WHERE workspace_id = $1",
    [workspaceId]
  );
  if (!rows[0]) return { elements: [], version: 0 };
  const { background, editors, ...board } = rows[0];
  const resolvedEditors =
    editors && Object.keys(editors).length > 0
      ? await resolveEditors(workspaceId, editors as Editors)
      : {};
  return {
    ...board,
    ...(background && { background }),
    ...(Object.keys(resolvedEditors).length > 0 && { editors: resolvedEditors }),
  };
}

// Changes the background. The version goes up so that other people notice.
// The caller must already have checked membership.
export async function saveBackground(workspaceId: string, background: string): Promise<void> {
  await pool.query(
    `INSERT INTO board (workspace_id, elements, background)
     VALUES ($1, '[]'::jsonb, $2)
     ON CONFLICT (workspace_id)
     DO UPDATE SET background = $2, version = board.version + 1, updated_at = now()`,
    [workspaceId, background]
  );
}

// Saves only if nobody else has saved since `baseVersion` was loaded.
// Returns the new version, or null if the caller's copy is out of date.
export async function saveBoard(
  workspaceId: string,
  elements: unknown[],
  baseVersion: number,
  editorName?: string,
  editorUserId?: string
): Promise<number | null> {
  // Sent as text: pg would otherwise turn a JavaScript array into a SQL array.
  const json = JSON.stringify(elements);

  // Worked out here, not in the browser, so nobody can sign another's name.
  // The version check below ensures the board has not changed since this read.
  const before = await loadBoard(workspaceId);
  if (baseVersion !== 0 && before.version !== baseVersion) return null;
  const rawStoredEditors: Editors = {};
  for (const [id, entry] of Object.entries(before.editors ?? {})) {
    rawStoredEditors[id] = entry.userId
      ? { userId: entry.userId, name: entry.name, at: entry.at }
      : { name: entry.name, at: entry.at };
  }
  const editors = editorName
    ? stampEditors(
        before.elements as { id: string }[],
        elements as { id: string }[],
        rawStoredEditors,
        editorName,
        new Date().toISOString(),
        editorUserId
      )
    : rawStoredEditors;
  const names = JSON.stringify(editors);

  const { rows } =
    baseVersion === 0
      ? await pool.query(
          `INSERT INTO board (workspace_id, elements, editors)
           VALUES ($1, $2::jsonb, $3::jsonb)
           ON CONFLICT (workspace_id) DO NOTHING
           RETURNING version`,
          [workspaceId, json, names]
        )
      : await pool.query(
          `UPDATE board
           SET elements = $2::jsonb, editors = $4::jsonb, version = version + 1, updated_at = now()
           WHERE workspace_id = $1 AND version = $3
           RETURNING version`,
          [workspaceId, json, baseVersion, names]
        );

  // Keep a record of whatever this save removed, and who removed it.
  if (rows[0] && editorName) {
    const kept = new Set((elements as { id: string }[]).map((e) => e.id));
    const gone = (before.elements as { id: string }[]).filter((e) => !kept.has(e.id));
    if (gone.length > 0) {
      await pool.query(
        `INSERT INTO board_deletion (workspace_id, element, deleted_by)
         SELECT $1, value, $3 FROM jsonb_array_elements($2::jsonb)`,
        [workspaceId, JSON.stringify(gone), editorName]
      );
    }
  }

  return rows[0]?.version ?? null;
}