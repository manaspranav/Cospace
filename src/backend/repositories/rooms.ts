import { pool } from "@/backend/db/pool";

// Creates a workspace and its owner membership atomically in one transaction.
export async function createRoomWithOwner(
  roomId: string,
  roomName: string,
  visibility: "private" | "public",
  ownerId: string
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO workspace (id, name, visibility, owner_id) VALUES ($1, $2, $3, $4)",
      [roomId, roomName, visibility, ownerId]
    );
    await client.query(
      "INSERT INTO workspace_member (workspace_id, user_id, role) VALUES ($1, $2, 'owner')",
      [roomId, ownerId]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
