import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { directKey, listChats, loadChat, loadFile, markRead, sendMessage } from "@/backend/services/chat";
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

describe("direct chat", () => {
  it("is private to the two people, including its files", async () => {
    const owner = await createUser("owner");
    const a = await createUser("member");
    const b = await createUser("other");
    users.push(owner, a, b);
    const roomId = await createWorkspace(owner);
    await addMember(roomId, a);
    await addMember(roomId, b);

    const key = directKey(owner, a);
    await sendMessage(roomId, owner, "note.txt", key, { name: "note.txt", image: false, data: Buffer.from("hi") });
    const [message] = (await loadChat(roomId, a, key)).messages;
    expect((await loadChat(roomId, a)).messages).toEqual([]);
    expect((await listChats(roomId, b)).every((c) => c.lastId === 0)).toBe(true);
    expect((await loadFile(roomId, a, message.id))?.name).toBe("note.txt");
    expect(await loadFile(roomId, b, message.id)).toBeNull();
  });
});
