import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { loadBoard, saveBoard } from "@/backend/services/board";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

let owner: string;

afterAll(async () => {
  await deleteUsers([owner]);
  await pool.end();
});

describe("who edited", () => {
  it("keeps the first name on untouched objects", async () => {
    owner = await createUser("owner");
    const roomId = await createWorkspace(owner);
    const line = { id: "a", type: "path", color: "#000000", width: 3, points: [[1, 2]] };

    await saveBoard(roomId, [line], 0, "Asha");
    await saveBoard(roomId, [line, { ...line, id: "b" }], 1, "Ben");

    const { editors } = await loadBoard(roomId);
    expect(editors?.a.name).toBe("Asha");
    expect(editors?.b.name).toBe("Ben");
  });
});
