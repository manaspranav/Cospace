import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/lib/db";
import { loadChat, markRead, sendMessage } from "@/server/chat";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

const users: string[] = [];

afterAll(async () => {
  await deleteUsers(users);
  await pool.end();
});

describe("room chat", () => {
  it("keeps messages and counts only other people's unread ones", async () => {
    const owner = await createUser("owner");
    const member = await createUser("member");
    users.push(owner, member);
    const roomId = await createWorkspace(owner);
    await addMember(roomId, member);

    await sendMessage(roomId, owner, "hello");
    await sendMessage(roomId, owner, "again");
    const before = await loadChat(roomId, member);
    expect(before.messages.map((m) => m.body)).toEqual(["hello", "again"]);
    expect(before.unread).toBe(2);
    expect((await loadChat(roomId, owner)).unread).toBe(0);

    await markRead(roomId, member, before.messages[1].id);
    await markRead(roomId, member, before.messages[0].id); // never moves backwards
    expect((await loadChat(roomId, member)).unread).toBe(0);
  });
});
