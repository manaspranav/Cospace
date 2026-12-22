import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { generateInviteToken } from "@/lib/security/invite-token";

export const INVITE_LIFETIME_DAYS = 7;
export const INVITE_MAX_USES = 10;

// The user's role in a workspace, or null if they are not a member.
export async function getWorkspaceRole(
  workspaceId: string,
  userId: string
): Promise<string | null> {
  const { rows } = await pool.query(
    "SELECT role FROM workspace_member WHERE workspace_id = $1 AND user_id = $2",
    [workspaceId, userId]
  );
  return rows[0]?.role ?? null;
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
