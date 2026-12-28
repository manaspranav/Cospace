import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { saveBoard } from "@/backend/services/board";
import { enterMeeting, keepMeeting, listAttendance, replyToMeeting, setMeetingRule } from "@/backend/services/meeting-state";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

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
    await keepMeeting(id); // must not start one
    expect(await enterMeeting(id, member)).toBe(false);
    expect(await enterMeeting(id, owner)).toBe(true);
    expect(await enterMeeting(id, member)).toBe(true);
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
