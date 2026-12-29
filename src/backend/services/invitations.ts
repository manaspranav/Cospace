import { randomUUID } from "node:crypto";
import { pool } from "@/backend/db/pool";
import { generateInviteToken, hashInviteToken } from "@/backend/security/invite-token";

export const INVITE_LIFETIME_DAYS = 7;
export const INVITE_MAX_USES = 10;

export type InvitationStatus = "active" | "expired" | "exhausted" | "revoked";

export type InvitationSummary = {
  id: string;
  createdAt: Date;
  expiresAt: Date;
  useCount: number;
  maxUses: number;
  revokedAt: Date | null;
  status: InvitationStatus;
};

// Lists invitation metadata for a workspace (never exposes token hashes or raw tokens).
// The caller must already have checked ownership.
export async function listInvitations(workspaceId: string): Promise<InvitationSummary[]> {
  const { rows } = await pool.query<InvitationSummary>(
    `SELECT
       id,
       created_at AS "createdAt",
       expires_at AS "expiresAt",
       use_count AS "useCount",
       max_uses AS "maxUses",
       revoked_at AS "revokedAt",
       CASE
         WHEN revoked_at IS NOT NULL THEN 'revoked'
         WHEN expires_at <= now() THEN 'expired'
         WHEN use_count >= max_uses THEN 'exhausted'
         ELSE 'active'
       END AS status
     FROM invitation
     WHERE workspace_id = $1
     ORDER BY created_at DESC`,
    [workspaceId]
  );
  return rows;
}

// The user's role in an active workspace, or null if they are not a member
// or the workspace is archived.
export async function getWorkspaceRole(
  workspaceId: string,
  userId: string
): Promise<string | null> {
  const { rows } = await pool.query(
    `SELECT m.role
     FROM workspace_member m
     JOIN workspace w ON w.id = m.workspace_id
     WHERE m.workspace_id = $1 AND m.user_id = $2 AND w.archived_at IS NULL`,
    [workspaceId, userId]
  );
  return rows[0]?.role ?? null;
}

// Checks whether an invite token points to an archived workspace, an active
// workspace, or is invalid/deleted. Only exposes "archived" to callers holding
// the real secret token hash.
export async function getInvitationWorkspaceState(
  token: string
): Promise<"active" | "archived" | "invalid"> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return "invalid";
  const { rows } = await pool.query(
    `SELECT w.archived_at AS "archivedAt",
            (i.revoked_at IS NULL AND i.expires_at > now() AND i.use_count < i.max_uses) AS usable
     FROM invitation i
     JOIN workspace w ON w.id = i.workspace_id
     WHERE i.token_hash = $1`,
    [hashInviteToken(token)]
  );
  const row = rows[0];
  if (!row) return "invalid";
  if (row.archivedAt !== null) return "archived";
  return row.usable ? "active" : "invalid";
}

// Saves a new invitation. The caller must already have checked ownership.
// The raw token is returned once and is never stored.
export async function createInvitation(workspaceId: string, createdBy: string) {
  const id = randomUUID();
  const { token, tokenHash } = generateInviteToken();

  const { rows } = await pool.query(
    `INSERT INTO invitation
       (id, workspace_id, token_hash, created_by, expires_at, max_uses)
     VALUES ($1, $2, $3, $4, now() + make_interval(days => $5), $6)
     RETURNING expires_at AS "expiresAt"`,
    [id, workspaceId, tokenHash, createdBy, INVITE_LIFETIME_DAYS, INVITE_MAX_USES]
  );

  return {
    id,
    token,
    expiresAt: rows[0].expiresAt as Date,
    maxUses: INVITE_MAX_USES,
  };
}

// Marks an invitation as revoked. The row is kept as a record.
// Matching on workspace_id too stops an owner of one room touching another room's link.
// Returns false if this room has no invitation with that ID.
export async function revokeInvitation(
  workspaceId: string,
  invitationId: string
): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE invitation
     SET revoked_at = COALESCE(revoked_at, now())
     WHERE id = $1 AND workspace_id = $2`,
    [invitationId, workspaceId]
  );
  return rowCount === 1;
}

export type AcceptResult = {
  workspaceId: string;
  alreadyMember: boolean;
  waiting?: boolean; // true until the owner admits them
};

// Members go straight in. Anyone else is put in the waiting room.
// Returns null if the link is unknown, expired, revoked, used up, or belongs to an archived room.
export async function acceptInvitation(
  token: string,
  userId: string
): Promise<AcceptResult | null> {
  // A transaction must run on a single connection, so borrow one from the pool.
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // FOR UPDATE locks this row, so two people can't both take the last use.
    const { rows } = await client.query(
      `SELECT i.id, i.workspace_id AS "workspaceId",
              (i.revoked_at IS NULL
                AND i.expires_at > now()
                AND i.use_count < i.max_uses) AS usable,
              w.archived_at AS "archivedAt"
       FROM invitation i
       JOIN workspace w ON w.id = i.workspace_id
       WHERE i.token_hash = $1
       FOR UPDATE OF i`,
      [hashInviteToken(token)]
    );
    const invitation = rows[0];

    let result: AcceptResult | null = null;

    if (invitation && invitation.archivedAt === null) {
      const { workspaceId } = invitation;
      const membership = await client.query(
        "SELECT 1 FROM workspace_member WHERE workspace_id = $1 AND user_id = $2",
        [workspaceId, userId]
      );

      if (membership.rowCount) {
        // Already in: nothing to add, and no use is consumed.
        result = { workspaceId, alreadyMember: true };
      } else {
        // A blocked user gets the same answer as for a bad link.
        const blocked = await client.query(
          "SELECT 1 FROM workspace_block WHERE workspace_id = $1 AND user_id = $2",
          [workspaceId, userId]
        );
        const pending = await client.query(
          "SELECT 1 FROM join_request WHERE workspace_id = $1 AND user_id = $2",
          [workspaceId, userId]
        );
        if (!blocked.rowCount && (pending.rowCount || invitation.usable)) {
          const inserted = await client.query(
            "INSERT INTO join_request (workspace_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            [workspaceId, userId]
          );
          // Count a use only for a new request.
          if (inserted.rowCount) {
            await client.query("UPDATE invitation SET use_count = use_count + 1 WHERE id = $1", [
              invitation.id,
            ]);
          }
          result = { workspaceId, alreadyMember: false, waiting: true };
        }
      }
    }

    await client.query("COMMIT");
    return result;
  } catch (error) {
    // Undo everything, so a failed join never uses up a slot.
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
