import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/lib/db";
import { enterMeeting, keepMeeting, setMeetingRule } from "@/server/meeting-state";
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
