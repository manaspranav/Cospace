import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createAuth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";
import { setTestEmailSink } from "@/backend/services/email";

const appUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const runPrefix = `198.51.${randomInt(10, 200)}`;
let ipCounter = 1;
const createdEmails: string[] = [];

const auth = createAuth({
  ...process.env,
  NODE_ENV: "test",
  TRUSTED_IP_HEADER: "x-test-client-ip",
});

function nextIp() {
  return `${runPrefix}.${++ipCounter}`;
}

function signUp(name: string, email: string) {
  return auth.handler(
    new Request(new URL("/api/auth/sign-up/email", appUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: new URL(appUrl).origin,
        "x-test-client-ip": nextIp(),
      },
      body: JSON.stringify({ name, email, password: "StrongPassword123!" }),
    })
  );
}

beforeEach(() => {
  setTestEmailSink(() => {});
});

afterAll(async () => {
  setTestEmailSink(null);
  if (createdEmails.length > 0) {
    await pool.query(`DELETE FROM "user" WHERE email = ANY($1::text[])`, [createdEmails]);
  }
  await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE $1`, [`${runPrefix}.%`]);
  await pool.end();
});

describe("L3 Better Auth display name validation", () => {
  it.each([
    ["empty name", ""],
    ["whitespace-only name", "    "],
    ["over 80 characters", "A".repeat(81)],
    ["control character", "Alice\u0007"],
    ["bidi override character", "Alice\u202EOwner"],
    ["bidi isolate character", "Alice\u2066Owner"],
  ])("rejects sign-up with %s and creates no user", async (_label, badName) => {
    const email = `l3-bad-${randomUUID()}@example.test`;
    createdEmails.push(email);
    const res = await signUp(badName, email);
    expect(res.status).toBe(400);
    const { rowCount } = await pool.query(`SELECT 1 FROM "user" WHERE email = $1`, [email]);
    expect(rowCount).toBe(0);
  });

  it("trims valid names and stores them safely", async () => {
    const email = `l3-ok-${randomUUID()}@example.test`;
    createdEmails.push(email);
    const res = await signUp("  आशा वर्मा  ", email);
    expect(res.status).toBe(200);
    const { rows } = await pool.query(`SELECT name FROM "user" WHERE email = $1`, [email]);
    expect(rows[0]?.name).toBe("आशा वर्मा");
  }, 15_000);
});
