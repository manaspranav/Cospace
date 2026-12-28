import { afterAll, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { POST as meetingHeartbeat } from "@/app/api/rooms/[roomId]/meeting/route";
import { saveBoard } from "@/backend/services/board";
import { enterMeeting, keepMeeting, listAttendance, markInCall, replyToMeeting, setMeetingRule } from "@/backend/services/meeting-state";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const loginAs = (id: string) =>
  vi.mocked(auth.api.getSession).mockResolvedValue({ user: { id, name: "Tester" } } as never);

const users: string[] = [];

async function room() {
  const owner = await createUser("owner");
  const member = await createUser("member");
  users.push(owner, member);
  const id = await createWorkspace(owner);
  await addMember(id, member);
  return { id, owner, member };
}

afterAll(async () => {
  await deleteUsers(users);
  await pool.end();
});

describe("who can start a meeting", () => {
  it("is only the owner at first, and members can join once it runs", async () => {
    const { id, owner, member } = await room();
    expect(await enterMeeting(id, member)).toBe(false);
    expect(await keepMeeting(id, member)).toBe(false); // must not start one
    expect(await enterMeeting(id, member)).toBe(false);
    expect(await enterMeeting(id, owner)).toBe(true);
    expect(await enterMeeting(id, member)).toBe(true);
  });

  it("only allows currently joined participants to keep an active meeting alive", async () => {
    const { id, owner, member } = await room();
    const declined = await createUser("declined");
    users.push(declined);
    await addMember(id, declined);

    const ping = (roomId: string) =>
      meetingHeartbeat(
        new Request(`http://localhost:3000/api/rooms/${roomId}/meeting`, { method: "POST" }),
        { params: Promise.resolve({ roomId }) }
      );

    // Owner starts and joins the meeting.
    await enterMeeting(id, owner);
    await replyToMeeting(id, owner, "joined");
    await replyToMeeting(id, declined, "declined");

    // Set meeting_seen_at slightly in the past (still active) to detect any spoofed refresh.
    const { rows: beforeRows } = await pool.query(
      `UPDATE workspace SET meeting_seen_at = now() - interval '20 seconds'
       WHERE id = $1 RETURNING meeting_seen_at`,
      [id]
    );
    const seenBefore = beforeRows[0].meeting_seen_at as Date;

    // Non-joined member cannot extend meeting_seen_at or spoof in_call_at.
    loginAs(member);
    expect((await ping(id)).status).toBe(403);
    expect(await markInCall(id, member)).toBe(false);

    // Declined member cannot extend meeting_seen_at or spoof in_call_at.
    loginAs(declined);
    expect((await ping(id)).status).toBe(403);
    expect((await listAttendance(id)).find((p) => p.userId === declined)?.status).toBe("declined");

    const { rows: unchangedRows } = await pool.query(
      "SELECT meeting_seen_at FROM workspace WHERE id = $1",
      [id]
    );
    expect(unchangedRows[0].meeting_seen_at).toEqual(seenBefore);

    // Joined owner CAN refresh the active meeting heartbeat.
    loginAs(owner);
    expect((await ping(id)).status).toBe(204);
    const { rows: updatedRows } = await pool.query(
      "SELECT meeting_seen_at FROM workspace WHERE id = $1",
      [id]
    );
    expect((updatedRows[0].meeting_seen_at as Date).getTime()).toBeGreaterThan(seenBefore.getTime());

    // Member from an earlier meeting cannot keep a new meeting alive.
    await pool.query(
      `UPDATE workspace_member
       SET meeting_reply = 'joined', meeting_reply_at = now() - interval '10 minutes'
       WHERE workspace_id = $1 AND user_id = $2`,
      [id, member]
    );
    loginAs(member);
    expect((await ping(id)).status).toBe(403);

    // Expired meeting (>45s) rejects heartbeat even for previously joined owner.
    await pool.query(
      "UPDATE workspace SET meeting_seen_at = now() - interval '60 seconds' WHERE id = $1",
      [id]
    );
    loginAs(owner);
    expect((await ping(id)).status).toBe(403);
  });

  it("shows the owner who joined, who declined and who has not answered", async () => {
    const { id, owner, member } = await room();
    const statusOf = async (userId: string) => (await listAttendance(id)).find((p) => p.userId === userId)?.status;
    await enterMeeting(id, owner);
    await replyToMeeting(id, owner, "joined");
    expect(await statusOf(owner)).toBe("in");
    expect(await statusOf(member)).toBe("waiting");
    await replyToMeeting(id, member, "declined");
    expect(await statusOf(member)).toBe("declined");
  });

  it("follows the selected and everyone rules, and never lets outsiders in", async () => {
    const { id, member } = await room();
    await setMeetingRule(id, { policy: "selected" });
    expect(await enterMeeting(id, member)).toBe(false);
    await setMeetingRule(id, { userId: member, allowed: true });
    expect(await enterMeeting(id, member)).toBe(true);
    const outsider = await createUser("outsider");
    users.push(outsider);
    await setMeetingRule(id, { policy: "everyone" });
    expect(await enterMeeting(id, outsider)).toBe(false);
  });
});

describe("deleted items", () => {
  it("records what was deleted and by whom", async () => {
    const { id } = await room();
    await saveBoard(id, [{ id: "a" }, { id: "b" }], 0, "Asha");
    await saveBoard(id, [{ id: "b" }], 1, "Ravi");
    const { rows } = await pool.query("SELECT element, deleted_by FROM board_deletion WHERE workspace_id = $1", [id]);
    expect(rows).toEqual([{ element: { id: "a" }, deleted_by: "Ravi" }]);
  });
});
