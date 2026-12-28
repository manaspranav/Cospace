import { pool } from "@/backend/db/pool";
import {
  buildMessagingOverview,
  type MessagingOverview,
  type OverviewMember,
  type OverviewThreadStat,
  type OverviewWorkspace,
} from "@/shared/domain/messaging-overview";

// Read-only loader for the /messages hub.
// Strictly scoped to active (non-archived) workspaces where `userId` is a member.
// Reuses existing `workspace`, `workspace_member`, `"user"`, `chat_message`, and `chat_read` tables.
export async function loadMessagingOverview(
  userId: string
): Promise<MessagingOverview> {
  // 1. All active workspaces the current user belongs to.
  const { rows: wsRows } = await pool.query<{
    id: string;
    name: string;
    role: string;
  }>(
    `SELECT w.id, w.name, m.role
     FROM workspace_member m
     JOIN workspace w ON w.id = m.workspace_id
     WHERE m.user_id = $1 AND w.archived_at IS NULL
     ORDER BY m.joined_at DESC
     LIMIT 100`,
    [userId]
  );

  if (wsRows.length === 0) {
    return { teamChats: [], privateChats: [] };
  }

  const workspaceIds = wsRows.map((w) => w.id);

  // 2. Members in those workspaces (only for rooms the current user belongs to).
  const { rows: memberRows } = await pool.query<{
    workspaceId: string;
    userId: string;
    name: string;
    role: string;
  }>(
    `SELECT m.workspace_id AS "workspaceId", u.id AS "userId", u.name, m.role
     FROM workspace_member m
     JOIN "user" u ON u.id = m.user_id
     WHERE m.workspace_id = ANY($1)
     ORDER BY (m.role = 'owner') DESC, u.name ASC`,
    [workspaceIds]
  );

  const membersByWorkspace = new Map<string, OverviewMember[]>();
  for (const row of memberRows) {
    const list = membersByWorkspace.get(row.workspaceId) ?? [];
    list.push({ userId: row.userId, name: row.name, role: row.role });
    membersByWorkspace.set(row.workspaceId, list);
  }

  const workspaces: OverviewWorkspace[] = wsRows.map((ws) => ({
    ...ws,
    members: membersByWorkspace.get(ws.id) ?? [],
  }));

  // 3. Latest message + unread count ONLY for `general` and direct chats involving `userId`.
  const dmPatternA = `dm:${userId}:%`;
  const dmPatternB = `dm:%:${userId}`;

  const { rows: statRows } = await pool.query<{
    workspaceId: string;
    conversation: string;
    lastId: number;
    preview: string;
    lastSender: string;
    at: Date | string | null;
    unread: number;
  }>(
    `SELECT
       c.workspace_id AS "workspaceId",
       c.conversation,
       max(c.id)::int AS "lastId",
       (array_agg(c.body ORDER BY c.id DESC))[1] AS preview,
       (array_agg(c.sender_id ORDER BY c.id DESC))[1] AS "lastSender",
       max(c.created_at) AS at,
       count(*) FILTER (
         WHERE c.sender_id <> $2
           AND c.id > COALESCE(r.last_read_id, 0)
       )::int AS unread
     FROM chat_message c
     LEFT JOIN chat_read r
       ON r.workspace_id = c.workspace_id
      AND r.user_id = $2
      AND r.conversation = c.conversation
     WHERE c.workspace_id = ANY($1)
       AND (
         c.conversation = 'general'
         OR c.conversation LIKE $3
         OR c.conversation LIKE $4
       )
     GROUP BY c.workspace_id, c.conversation`,
    [workspaceIds, userId, dmPatternA, dmPatternB]
  );

  const stats: OverviewThreadStat[] = statRows.map((r) => ({
    workspaceId: r.workspaceId,
    conversation: r.conversation,
    lastId: r.lastId,
    preview: r.preview ?? "",
    lastSender: r.lastSender ?? "",
    at: r.at ? new Date(r.at).toISOString() : null,
    unread: r.unread ?? 0,
  }));

  return buildMessagingOverview(userId, workspaces, stats);
}
