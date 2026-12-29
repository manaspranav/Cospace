import { randomInt } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { auth, createAuth } from "@/backend/auth/auth";
import { resolveProxyIpConfig } from "@/backend/config/proxy";
import { pool } from "@/backend/db/pool";
import { requireClientIp } from "@/backend/security/client-ip";

const appUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const run = randomInt(10, 200);

function postSignIn(
  instance: ReturnType<typeof createAuth>,
  headers: Record<string, string> = {}
) {
  return instance.handler(
    new Request(new URL("/api/auth/sign-in/email", appUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: new URL(appUrl).origin,
        ...headers,
      },
      body: JSON.stringify({ email: "nobody@example.test", password: "wrong-password" }),
    })
  );
}

afterAll(async () => {
  await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE $1`, [`198.51.${run}.%`]);
  await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE '127.0.0.1|/sign-in/email'`);
  await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE 'no-trusted-ip|/sign-in/email'`);
  await pool.end();
});

describe("M2 trusted proxy configuration validation", () => {
  it("fails closed when no trusted header is configured in production", () => {
    const cfg = resolveProxyIpConfig({ NODE_ENV: "production" });
    expect(cfg.mode).toBe("fail-closed");
    expect(cfg.ipAddressHeaders).toEqual([]);
  });

  it("throws in production if x-forwarded-for is set without TRUSTED_PROXY_CIDRS", () => {
    expect(() =>
      resolveProxyIpConfig({
        NODE_ENV: "production",
        TRUSTED_IP_HEADER: "x-forwarded-for",
      })
    ).toThrow(/TRUSTED_PROXY_CIDRS/);
  });

  it("throws on invalid TRUSTED_IP_HEADER or malformed TRUSTED_PROXY_CIDRS", () => {
    expect(() =>
      resolveProxyIpConfig({
        NODE_ENV: "production",
        TRUSTED_IP_HEADER: "x-forwarded-for, x-real-ip",
      })
    ).toThrow(/Invalid TRUSTED_IP_HEADER/);

    expect(() =>
      resolveProxyIpConfig({
        NODE_ENV: "production",
        TRUSTED_IP_HEADER: "x-forwarded-for",
        TRUSTED_PROXY_CIDRS: "not-a-cidr, 10.0.0.0/8",
      })
    ).toThrow(/Invalid TRUSTED_PROXY_CIDRS/);
  });

  it("accepts a single overwritten proxy header or valid trusted proxy CIDRs", () => {
    expect(
      resolveProxyIpConfig({
        NODE_ENV: "production",
        TRUSTED_IP_HEADER: "cf-connecting-ip",
      })
    ).toMatchObject({
      mode: "trusted-header",
      ipAddressHeaders: ["cf-connecting-ip"],
    });

    expect(
      resolveProxyIpConfig({
        NODE_ENV: "production",
        TRUSTED_IP_HEADER: "x-forwarded-for",
        TRUSTED_PROXY_CIDRS: "10.0.0.10, 192.0.2.0/24",
      })
    ).toMatchObject({
      mode: "trusted-proxy-chain",
      ipAddressHeaders: ["x-forwarded-for"],
      trustedProxies: ["10.0.0.10", "192.0.2.0/24"],
    });
  });
});

describe("M2 IP spoofing & trusted proxy rate limiting", () => {
  beforeEach(async () => {
    await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE '127.0.0.1|/sign-in/email'`);
    await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE 'no-trusted-ip|/sign-in/email'`);
  });

  it("ignores spoofed X-Forwarded-For headers in default fail-closed mode", async () => {
    expect((await postSignIn(auth, { "x-forwarded-for": "203.0.113.10" })).status).toBe(401);
    expect((await postSignIn(auth, { "x-forwarded-for": "203.0.113.11" })).status).toBe(401);
    expect((await postSignIn(auth, { "x-forwarded-for": "203.0.113.12" })).status).toBe(401);
    expect((await postSignIn(auth, { "x-forwarded-for": "203.0.113.13" })).status).toBe(429);
  });

  it("ignores spoofed X-Forwarded-For when configured with cf-connecting-ip", async () => {
    const cfAuth = createAuth({
      ...process.env,
      NODE_ENV: "test",
      TRUSTED_IP_HEADER: "cf-connecting-ip",
    });

    const realClient = `198.51.${run}.1`;
    const otherClient = `198.51.${run}.2`;

    for (let i = 0; i < 3; i++) {
      const res = await postSignIn(cfAuth, {
        "cf-connecting-ip": realClient,
        "x-forwarded-for": `203.0.113.${i + 1}`,
      });
      expect(res.status).toBe(401);
    }

    // 4th attempt with a DIFFERENT spoofed X-Forwarded-For is still blocked.
    expect(
      (
        await postSignIn(cfAuth, {
          "cf-connecting-ip": realClient,
          "x-forwarded-for": "203.0.113.99",
        })
      ).status
    ).toBe(429);

    // Distinct legitimate client IP is unaffected.
    expect(
      (await postSignIn(cfAuth, { "cf-connecting-ip": otherClient })).status
    ).toBe(401);
  });

  it("strips trusted proxy hops from the right and ignores spoofed leftmost X-Forwarded-For entries", async () => {
    const chainAuth = createAuth({
      ...process.env,
      NODE_ENV: "test",
      TRUSTED_IP_HEADER: "x-forwarded-for",
      TRUSTED_PROXY_CIDRS: "10.0.0.10, 192.0.2.0/24",
    });

    const realClient = `198.51.${run}.50`;
    for (let i = 0; i < 3; i++) {
      const res = await postSignIn(chainAuth, {
        "x-forwarded-for": `203.0.113.${i + 1}, ${realClient}, 192.0.2.15, 10.0.0.10`,
      });
      expect(res.status).toBe(401);
    }

    const blocked = await postSignIn(chainAuth, {
      "x-forwarded-for": `192.168.99.99, ${realClient}, 192.0.2.15, 10.0.0.10`,
    });
    expect(blocked.status).toBe(429);
  });

  it("shares a single bucket on direct unproxied requests without headers", async () => {
    const directAuth = createAuth({
      ...process.env,
      NODE_ENV: "test",
      TRUSTED_IP_HEADER: "",
    });

    for (let i = 0; i < 3; i++) {
      expect((await postSignIn(directAuth)).status).toBe(401);
    }
    expect((await postSignIn(directAuth)).status).toBe(429);
  });
});

describe("production login route without a shared bucket", () => {
  it("keeps unidentified requests from using up anyone's login attempts", async () => {
    await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE 'no-trusted-ip|%'`);
    const env = { ...process.env, TRUSTED_IP_HEADER: "cf-connecting-ip", TRUSTED_PROXY_CIDRS: "" };
    const instance = createAuth({ ...env, NODE_ENV: "test" });
    const guarded = requireClientIp(instance.handler, { ...env, NODE_ENV: "production" });
    const signIn = (headers?: Record<string, string>) =>
      postSignIn({ ...instance, handler: guarded }, headers);
    const attacker = { "cf-connecting-ip": `198.51.${run}.101` };
    const victim = { "cf-connecting-ip": `198.51.${run}.102` };

    for (let i = 0; i < 5; i++) expect((await signIn()).status).toBe(503);

    for (let i = 0; i < 3; i++) expect((await signIn(attacker)).status).toBe(401);
    expect((await signIn(attacker)).status).toBe(429);
    expect((await signIn(victim)).status).toBe(401);

    const shared = await pool.query(`SELECT 1 FROM "rateLimit" WHERE key LIKE 'no-trusted-ip|%'`);
    expect(shared.rowCount).toBe(0);
  });
});
