import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { inspect, promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { auth } from "@/backend/auth/auth";
import { createPool, pool } from "@/backend/db/pool";

// Security finding #5: row contents and connection details must not reach logs.

const email = "leak.probe@example.test";
const userId = "test-log-redaction";
const insertUser = `INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, $2, $3, false)`;

async function failure(run: Promise<unknown>) {
  const error = await run.then(
    () => {
      throw new Error("Expected the query to fail.");
    },
    (e: Error & { code?: string; constraint?: string; column?: string }) => e
  );
  return { error, printed: inspect(error, { depth: 10 }) };
}

const cleanUp = () => pool.query(`DELETE FROM "user" WHERE id LIKE $1`, [`${userId}%`]);

beforeAll(async () => {
  await cleanUp();
  await pool.query(insertUser, [userId, "Probe", email]);
});
afterAll(cleanUp);

describe("database errors carry no row data", () => {
  it("removes the duplicate value but keeps the diagnostics", async () => {
    const { error, printed } = await failure(
      pool.query(insertUser, [`${userId}-2`, "Probe", email])
    );
    expect(printed).not.toContain(email);
    expect(error).toMatchObject({ code: "23505", constraint: "user_email_key" });
  });

  it("removes the failing row, also on a checked-out client", async () => {
    const client = await pool.connect();
    try {
      const { error, printed } = await failure(
        client.query(insertUser, [`${userId}-3`, null, "other.probe@example.test"])
      );
      expect(printed).not.toContain("other.probe");
      expect(error).toMatchObject({ code: "23502", column: "name" });
    } finally {
      client.release();
    }
  });

  it.each([
    ["SELECT $1::int", "secret-token-value"],
    ["SELECT $1::int", "99999999999999999999"],
    ["SELECT $1::jsonb", '{"secret-token-value'],
  ])("removes the input value from %s errors", async (sql, value) => {
    const { printed } = await failure(pool.query(sql, [value]));
    expect(printed).not.toContain(value.replace('{"', ""));
  });

  it("keeps a failed sign-up out of Better Auth's log", async () => {
    const logged: unknown[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...args) => {
      logged.push(...args);
    });
    // NOT VALID plus a name match limits the failure to this test's insert.
    await pool.query(
      `ALTER TABLE "user" ADD CONSTRAINT test_log_probe CHECK (name <> 'Log Probe') NOT VALID`
    );
    try {
      await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE '%/sign-up/email'`);
      await auth.handler(
        new Request("http://localhost:3000/api/auth/sign-up/email", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000" },
          body: JSON.stringify({
            name: "Log Probe",
            email: "signup.probe@example.test",
            password: "Probe-password-123",
          }),
        })
      );
    } finally {
      await pool.query(`ALTER TABLE "user" DROP CONSTRAINT test_log_probe`);
      spy.mockRestore();
    }
    const printed = inspect(logged, { depth: 10 });
    expect(printed).toContain("test_log_probe");
    expect(printed).not.toContain("signup.probe");
    expect(printed).not.toContain("Probe-password-123");
  });
});

describe("a dropped idle connection", () => {
  it("logs only the error code and does not stop the process", async () => {
    const own = createPool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { rows } = await own.query("SELECT pg_backend_pid() AS pid");
      await pool.query("SELECT pg_terminate_backend($1)", [rows[0].pid]);
      await vi.waitFor(() => expect(spy).toHaveBeenCalled());
      expect(spy.mock.calls).toEqual([["[db] idle connection failed", { code: "57P01" }]]);
    } finally {
      spy.mockRestore();
      await own.end();
    }
  });
});

describe("a failed migration", () => {
  it("does not print the value that caused it", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "migrate-"));
    try {
      await mkdir(path.join(dir, "migrations"));
      await writeFile(
        path.join(dir, "migrations", "zz_log_probe.sql"),
        `SELECT 'row.secret@example.test'::int;`
      );
      const script = path.resolve("scripts/migrate.mjs");
      const result = await promisify(execFile)("node", [script, "--test"], { cwd: dir }).then(
        () => "succeeded",
        (e: { stderr: string }) => e.stderr
      );
      expect(result).toContain("22P02");
      expect(result).not.toContain("row.secret");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
