import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { recordPresenceAndListOnline } from "@/backend/repositories/presence";
import { loadBoard, saveBoard } from "@/backend/services/board";
import { listChats, loadChat, sendMessage } from "@/backend/services/chat";
import { addMember, createUser, createWorkspace, deleteUsers } from "./helpers/db";

const createdUsers: string[] = [];

afterAll(async () => {
  if (createdUsers.length > 0) await deleteUsers(createdUsers);
  await pool.end();
});

describe("who edited", () => {
  it("keeps the first name on untouched objects", async () => {
    const owner = await createUser("owner");
    createdUsers.push(owner);
    const roomId = await createWorkspace(owner);
    const line = { id: "a", type: "path", color: "#000000", width: 3, points: [[1, 2]] };

    await saveBoard(roomId, [line], 0, "Asha");
    await saveBoard(roomId, [line, { ...line, id: "b" }], 1, "Ben");

    const { editors } = await loadBoard(roomId);
    expect(editors?.a.name).toBe("Asha");
    expect(editors?.b.name).toBe("Ben");
  });

  it("distinguishes duplicate display names by stable userId and identifies the real owner in board, chat, and presence", async () => {
    const owner = await createUser("dup-owner");
    const impostor = await createUser("dup-member");
    createdUsers.push(owner, impostor);

    await pool.query(`UPDATE "user" SET name = 'Jordan Lee' WHERE id = ANY($1::text[])`, [
      [owner, impostor],
    ]);

    const roomId = await createWorkspace(owner);
    await addMember(roomId, impostor);

    // Board editor attribution uses userId and resolves live owner identity.
    const elA = { id: "el-a", type: "path", color: "#000000", width: 3, points: [[1, 2]] };
    const elB = { id: "el-b", type: "path", color: "#000000", width: 3, points: [[3, 4]] };
    await saveBoard(roomId, [elA], 0, "Jordan Lee", owner);
    await saveBoard(roomId, [elA, elB], 1, "Jordan Lee", impostor);

    const { editors } = await loadBoard(roomId);
    expect(editors?.["el-a"]).toMatchObject({ userId: owner, name: "Jordan Lee", isOwner: true });
    expect(editors?.["el-b"]).toMatchObject({ userId: impostor, name: "Jordan Lee", isOwner: false });

    // Live name updates resolve through userId without losing attribution.
    await pool.query(`UPDATE "user" SET name = 'Jordan (Real)' WHERE id = $1`, [owner]);
    const reloaded = await loadBoard(roomId);
    expect(reloaded.editors?.["el-a"].name).toBe("Jordan (Real)");
    expect(reloaded.editors?.["el-b"].name).toBe("Jordan Lee");

    // Chat identifies only the real owner even when display names match.
    await pool.query(`UPDATE "user" SET name = 'Jordan Lee' WHERE id = $1`, [owner]);
    await sendMessage(roomId, owner, "Hello from owner");
    await sendMessage(roomId, impostor, "Hello from member");
    const chat = await loadChat(roomId, impostor);
    const ownerMsg = chat.messages.find((m) => m.senderId === owner);
    const memberMsg = chat.messages.find((m) => m.senderId === impostor);
    expect(ownerMsg?.isOwner).toBe(true);
    expect(memberMsg?.isOwner).toBe(false);

    const memberChats = await listChats(roomId, impostor);
    expect(memberChats.find((c) => c.peer === owner)?.isOwner).toBe(true);

    // Presence identifies owner role accurately.
    await recordPresenceAndListOnline(roomId, owner);
    const online = await recordPresenceAndListOnline(roomId, impostor);
    expect(online.find((p) => p.userId === owner)?.role).toBe("owner");
    expect(online.find((p) => p.userId === impostor)?.role).toBe("member");
  });
});
