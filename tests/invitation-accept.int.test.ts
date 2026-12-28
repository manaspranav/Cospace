import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { answerJoinRequest, getJoinStatus } from "@/backend/services/access";
import { acceptInvitation, createInvitation } from "@/backend/services/invitations";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

let owner: string;
let guest: string;
let secondGuest: string;
let roomId: string;
let invite: { id: string; token: string };

// Changes the current invitation to set up a situation, e.g. "already expired".
async function setInvitation(change: string) {
  await pool.query(`UPDATE invitation SET ${change} WHERE id = $1`, [invite.id]);
}

async function useCount(): Promise<number> {
  const { rows } = await pool.query("SELECT use_count FROM invitation WHERE id = $1", [invite.id]);
  return rows[0].use_count;
}

async function roleOf(userId: string): Promise<string | null> {
  const { rows } = await pool.query(
    "SELECT role FROM workspace_member WHERE workspace_id = $1 AND user_id = $2",
    [roomId, userId]
  );
  return rows[0]?.role ?? null;
}

beforeAll(async () => {
  owner = await createUser("owner");
  guest = await createUser("guest");
  secondGuest = await createUser("second");
  roomId = await createWorkspace(owner);
});

afterAll(async () => {
  await deleteUsers([owner, guest, secondGuest]);
  await pool.end();
});

beforeEach(async () => {
  await pool.query("DELETE FROM workspace_member WHERE workspace_id = $1 AND user_id <> $2", [
    roomId,
    owner,
  ]);
  await pool.query("DELETE FROM join_request WHERE workspace_id = $1", [roomId]);
  invite = await createInvitation(roomId, owner);
});

describe("acceptInvitation", () => {
  it("makes a newcomer wait and counts one use", async () => {
    expect(await acceptInvitation(invite.token, guest)).toEqual({
      workspaceId: roomId,
      alreadyMember: false,
      waiting: true,
    });
    expect(await roleOf(guest)).toBeNull();
    expect(await useCount()).toBe(1);
  });

  it("lets them in once admitted, and straight back in later", async () => {
    await acceptInvitation(invite.token, guest);
    expect(await answerJoinRequest(roomId, guest, true)).toBe(true);
    expect(await roleOf(guest)).toBe("member");
    expect((await acceptInvitation(invite.token, guest))?.alreadyMember).toBe(true);
  });

  it("keeps a denied person out", async () => {
    await acceptInvitation(invite.token, guest);
    await answerJoinRequest(roomId, guest, false);
    expect(await getJoinStatus(roomId, guest)).toBe("none");
    expect(await answerJoinRequest(roomId, guest, true)).toBe(false);
  });

  it("rejects an unknown token", async () => {
    expect(await acceptInvitation("not-a-real-token", guest)).toBeNull();
    expect(await roleOf(guest)).toBeNull();
  });

  it.each([
    ["expired", "expires_at = now() - interval '1 minute'"],
    ["revoked", "revoked_at = now()"],
    ["used up", "use_count = max_uses"],
  ])("rejects a link that is %s", async (_label, change) => {
    await setInvitation(change);
    const before = await useCount();

    expect(await acceptInvitation(invite.token, guest)).toBeNull();
    expect(await roleOf(guest)).toBeNull();
    expect(await useCount()).toBe(before);
  });

  it("does not consume a use or change the role of an existing member", async () => {
    expect(await acceptInvitation(invite.token, owner)).toEqual({
      workspaceId: roomId,
      alreadyMember: true,
    });
    expect(await roleOf(owner)).toBe("owner");
    expect(await useCount()).toBe(0);
  });

  it("counts one use when the same person accepts twice at once", async () => {
    await Promise.all([
      acceptInvitation(invite.token, guest),
      acceptInvitation(invite.token, guest),
    ]);
    expect(await useCount()).toBe(1);
  });

  it("lets only one of two people take the last use", async () => {
    await setInvitation("max_uses = 1");

    const results = await Promise.all([
      acceptInvitation(invite.token, guest),
      acceptInvitation(invite.token, secondGuest),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await useCount()).toBe(1);
    const states = [await getJoinStatus(roomId, guest), await getJoinStatus(roomId, secondGuest)];
    expect(states.filter((s) => s === "waiting")).toHaveLength(1);
  });

  it("does not consume a use if adding the member fails", async () => {
    // This user ID does not exist, so the database refuses the membership row.
    await expect(acceptInvitation(invite.token, "no-such-user")).rejects.toMatchObject({
      code: "23503",
    });
    expect(await useCount()).toBe(0);
  });
});