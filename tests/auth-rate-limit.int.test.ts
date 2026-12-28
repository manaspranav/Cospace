import { randomInt } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { auth } from "@/backend/auth/auth";
import { pool } from "@/backend/db/pool";

const appUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

// Made-up addresses, different on every run so old counts cannot interfere.
const prefix = `10.${randomInt(256)}.${randomInt(256)}`;

function signIn(ip: string) {
  return auth.handler(
    new Request(new URL("/api/auth/sign-in/email", appUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: new URL(appUrl).origin,
        "X-Forwarded-For": ip,
      },
      body: JSON.stringify({ email: "nobody@example.test", password: "wrong-password" }),
    })
  );
}

afterAll(async () => {
  await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE $1`, [`${prefix}.%`]);
  await pool.end();
});

describe("login rate limit", () => {
  it("blocks the fourth quick attempt, but not someone else", async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      expect((await signIn(`${prefix}.1`)).status).toBe(401);
    }
    expect((await signIn(`${prefix}.1`)).status).toBe(429);
    expect((await signIn(`${prefix}.2`)).status).toBe(401);
  });
});