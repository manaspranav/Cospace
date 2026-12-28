import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { GET } from "@/app/api/rooms/[roomId]/board/route";
import { saveBoard } from "@/backend/services/board";
import { createUser, createWorkspace, deleteUsers } from "./helpers/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/backend/auth/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

let owner: string;
let roomId: string;

async function load(query: string) {
  const response = await GET(
    new Request(`http://localhost:3000/api/rooms/${roomId}/board${query}`),
    { params: Promise.resolve({ roomId }) }
  );
  return response.json();
}

beforeAll(async () => {
  owner = await createUser("owner");
  roomId = await createWorkspace(owner);
  vi.mocked(auth.api.getSession).mockResolvedValue({ user: { id: owner } } as never);
  await saveBoard(roomId, [], 0);
});

afterAll(async () => {
  await deleteUsers([owner]);
  await pool.end();
});

describe("GET board with ?since=", () => {
  it("sends the drawing when no version is given", async () => {
    expect(await load("")).toEqual({ elements: [], version: 1 });
  });

  it("sends the drawing to someone who is behind", async () => {
    expect(await load("?since=0")).toEqual({ elements: [], version: 1 });
  });

  it("sends only the version to someone who is up to date", async () => {
    expect(await load("?since=1")).toEqual({ version: 1 });
  });
});