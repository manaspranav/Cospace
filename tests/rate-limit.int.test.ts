import { randomBytes } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/backend/db/pool";
import { rateLimit } from "@/backend/security/rate-limit";

const run = `test-${randomBytes(4).toString("hex")}`;

afterAll(async () => {
  await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE $1`, [`api|${run}%`]);
  await pool.end();
});

describe("rateLimit", () => {
  it("allows up to the limit, then answers 429 with a wait time", async () => {
    expect(await rateLimit(`${run}-a`, 2)).toBeNull();
    expect(await rateLimit(`${run}-a`, 2)).toBeNull();

    const refused = await rateLimit(`${run}-a`, 2);
    expect(refused?.status).toBe(429);
    expect(Number(refused?.headers.get("Retry-After"))).toBeGreaterThan(0);

    // A different key has its own count.
    expect(await rateLimit(`${run}-b`, 2)).toBeNull();
  });

  it("starts counting again after a minute", async () => {
    await rateLimit(`${run}-c`, 1);
    await pool.query(`UPDATE "rateLimit" SET "lastRequest" = "lastRequest" - 61000 WHERE key = $1`, [
      `api|${run}-c`,
    ]);
    expect(await rateLimit(`${run}-c`, 1)).toBeNull();
  });

  it("counts requests that arrive at the same moment", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => rateLimit(`${run}-d`, 5)));
    expect(results.filter((result) => result === null)).toHaveLength(5);
  });
});