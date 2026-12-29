import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { describeError, scriptDbConfig } from "../scripts/lib/db.mjs";

const id = randomBytes(6).toString("hex");
const email = `script-${id}@example.test`;
const userName = `Private Person ${id}`;
const roomName = `Secret Project ${id}`;
const externalAccountId = `external-${id}`;
const providerName = `provider-${id}`;
const passwordHash = `hash-${id}`;

// Only read-only scripts and the cleanup dry run are executed here.
async function runScript(...args: string[]) {
  const { stdout, stderr } = await promisify(execFile)(process.execPath, args, {
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_TEST },
  });
  return stdout + stderr;
}

beforeAll(async () => {
  await pool.query(
    `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, true, now(), now())`,
    [id, userName, email]
  );
  await pool.query(
    "INSERT INTO workspace (id, name, visibility, owner_id) VALUES ($1, $2, 'private', $3)",
    [id, roomName, id]
  );
  await pool.query(
    `INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $1, $4, now(), now())`,
    [id, externalAccountId, providerName, passwordHash]
  );
});

afterAll(async () => {
  await pool.query("DELETE FROM workspace WHERE id = $1", [id]);
  await pool.query('DELETE FROM "user" WHERE id = $1', [id]);
  await pool.end();
});

describe("database scripts", () => {
  it.each(["list-users", "list-workspaces"])("%s prints IDs but no personal data", async (name) => {
    const output = await runScript(`scripts/${name}.mjs`);
    expect(output).toContain(id);
    for (const secret of [email, userName, roomName]) expect(output).not.toContain(secret);
  });

  it("list-accounts prints only counts", async () => {
    const output = await runScript("scripts/list-accounts.mjs");
    expect(output.trim()).toMatch(/^\{"accounts":[1-9]\d*,"accounts_with_password":[1-9]\d*\}$/);
    for (const secret of [id, externalAccountId, providerName, passwordHash]) {
      expect(output).not.toContain(secret);
    }
  });

  it("cleanup dry run still works", async () => {
    expect(await runScript("scripts/cleanup-retention.mjs", "--dry-run", "--test")).toMatch(
      /\[dry-run\] orphan board_image rows/
    );
  });
});

describe("script connection settings", () => {
  const remote = "postgresql://app:pw@db.example/cospace";

  it.each([
    remote,
    "postgresql://app:pw@localhost/cospace?host=db.example",
    "postgresql://app:pw@10.0.0.5/cospace",
  ])("verifies TLS for the remote database %#, without NODE_ENV", (DATABASE_URL) => {
    expect(scriptDbConfig({ env: { DATABASE_URL } }).ssl).toEqual({ rejectUnauthorized: true });
  });

  it("refuses weakened TLS for a remote database", () => {
    for (const env of [
      { DATABASE_URL: `${remote}?sslmode=no-verify` },
      { DATABASE_URL: remote, DATABASE_SSL_MODE: "disable" },
    ]) {
      expect(() => scriptDbConfig({ env })).toThrow(/Insecure database TLS/);
    }
  });

  it("keeps a local database usable without TLS", () => {
    const env = { DATABASE_URL: "postgres://postgres:pw@127.0.0.1:5432/dev" };
    const config = scriptDbConfig({ env });
    expect(config.ssl).toBeUndefined();
    expect(config.statement_timeout).toBe(30_000);
    expect(config.connectionTimeoutMillis).toBe(10_000);
    expect(scriptDbConfig({ env, longRunning: true }).statement_timeout).toBeUndefined();
  });

  it("leaves row values out of error output", () => {
    const error = Object.assign(new Error("duplicate key"), { code: "23505", detail: email });
    expect(describeError(error)).toBe("23505: duplicate key");
  });
});
