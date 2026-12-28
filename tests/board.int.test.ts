import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { loadBoard, saveBoard } from "@/backend/services/board";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

let owner: string;
let roomId: string;
let otherRoomId: string;

beforeAll(async () => {
  owner = await createUser("owner");
  roomId = await createWorkspace(owner);
  otherRoomId = await createWorkspace(owner);
});

afterAll(async () => {
  await deleteUsers([owner]);
  await pool.end();
});

beforeEach(async () => {
  await pool.query("DELETE FROM board WHERE workspace_id = ANY($1)", [[roomId, otherRoomId]]);
});

describe("board storage", () => {
  it("starts empty at version 0", async () => {
    expect(await loadBoard(roomId)).toEqual({ elements: [], version: 0 });
  });

  it("saves and loads a drawing", async () => {
    expect(await saveBoard(roomId, [{ id: "a" }], 0)).toBe(1);
    expect(await loadBoard(roomId)).toEqual({ elements: [{ id: "a" }], version: 1 });
  });

  it("raises the version on each save", async () => {
    await saveBoard(roomId, [], 0);
    expect(await saveBoard(roomId, [{ id: "b" }], 1)).toBe(2);
  });

  it("refuses an out-of-date save and keeps the newer drawing", async () => {
    await saveBoard(roomId, [], 0);
    await saveBoard(roomId, [{ id: "newer" }], 1);

    expect(await saveBoard(roomId, [{ id: "older" }], 1)).toBeNull();
    expect((await loadBoard(roomId)).elements).toEqual([{ id: "newer" }]);
  });

  it("lets only one of two simultaneous first saves win", async () => {
    const results = await Promise.all([
      saveBoard(roomId, [{ id: "one" }], 0),
      saveBoard(roomId, [{ id: "two" }], 0),
    ]);
    expect(results.filter((version) => version !== null)).toEqual([1]);
  });

  it("keeps each room's drawing separate", async () => {
    await saveBoard(roomId, [{ id: "a" }], 0);
    expect((await loadBoard(otherRoomId)).elements).toEqual([]);
  });
});