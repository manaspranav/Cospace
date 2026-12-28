import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";
import { createAuth } from "@/backend/auth/auth";
import { validateBetterAuthSecret } from "@/backend/config/env";
import { pool } from "@/backend/db/pool";
import {
  EmailDeliveryError,
  sendEmail,
  setTestEmailSink,
  type OutgoingEmail,
} from "@/backend/services/email";

const appUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const origin = new URL(appUrl).origin;
const sent: OutgoingEmail[] = [];
const createdEmails: string[] = [];
const usedIps: string[] = [];
const runPrefix = `198.18.${randomInt(1, 250)}`;
let ipCounter = 1;

// Dedicated auth instance keyed by a unique test header so parallel test files
// never wipe or collide with each other's rateLimit rows.
const testAuth = createAuth({
  ...process.env,
  NODE_ENV: "test",
  TRUSTED_IP_HEADER: "x-test-client-ip",
});

let currentIp = "";

function nextIp() {
  const ip = `${runPrefix}.${ipCounter++}`;
  usedIps.push(ip);
  return ip;
}

function uniqueEmail(prefix: string) {
  const e = `${prefix}-${randomUUID().slice(0, 8)}@example.test`;
  createdEmails.push(e);
  return e;
}

function authPost(path: string, body: object, ip = currentIp) {
  return testAuth.handler(
    new Request(new URL(`/api/auth${path}`, appUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        "x-test-client-ip": ip,
      },
      body: JSON.stringify(body),
    })
  );
}

function authGet(path: string, ip = currentIp) {
  return testAuth.handler(
    new Request(new URL(`/api/auth${path}`, appUrl), {
      method: "GET",
      headers: { "x-test-client-ip": ip },
    })
  );
}

function extractToken(urlOrText: string): string {
  const queryMatch = urlOrText.match(/[?&]token=([^&\s"<]+)/);
  if (queryMatch) return decodeURIComponent(queryMatch[1]);
  const pathMatch = urlOrText.match(/\/reset-password\/([^?\s"<]+)/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  throw new Error(`No token found in email: ${urlOrText}`);
}

beforeEach(() => {
  sent.length = 0;
  currentIp = nextIp();
  setTestEmailSink(async (email) => {
    sent.push(email);
  });
});

afterAll(async () => {
  setTestEmailSink(null);
  if (createdEmails.length > 0) {
    await pool.query(`DELETE FROM "user" WHERE email = ANY($1::text[])`, [
      createdEmails,
    ]);
  }
  await pool.query(`DELETE FROM "rateLimit" WHERE key LIKE $1`, [`${runPrefix}.%`]);
  await pool.end();
});

describe("M1 email verification", () => {
  it("requires email verification on sign-up, blocks unverified login, and verifies cleanly once", async () => {
    const email = uniqueEmail("verify");
    const password = "StrongPassword123!";

    const signUpRes = await authPost("/sign-up/email", {
      name: "Verify Tester",
      email,
      password,
      callbackURL: "/verify-email?verified=1",
    });
    expect(signUpRes.status).toBe(200);
    const signUpJson = await signUpRes.json();
    expect(signUpJson.token).toBeNull();

    expect(sent).toHaveLength(1);
    expect(sent[0].kind).toBe("verification");
    const token = extractToken(sent[0].text);

    // Unverified sign-in is rejected with EMAIL_NOT_VERIFIED.
    const blockedLogin = await authPost("/sign-in/email", { email, password });
    expect(blockedLogin.status).toBe(403);
    expect((await blockedLogin.json()).code).toBe("EMAIL_NOT_VERIFIED");

    // Verify email using the issued token.
    const verifyRes = await authGet(`/verify-email?token=${encodeURIComponent(token)}`);
    expect(verifyRes.status).toBe(200);
    expect((await verifyRes.json()).status).toBe(true);

    // Reusing the same verification token does NOT mint a new session cookie.
    const replayRes = await authGet(`/verify-email?token=${encodeURIComponent(token)}`);
    expect(replayRes.status).toBe(200);
    expect(replayRes.headers.get("set-cookie")).toBeNull();

    // Now email/password login succeeds.
    const okLogin = await authPost("/sign-in/email", { email, password });
    expect(okLogin.status).toBe(200);
  }, 15_000);

  it("rejects expired verification tokens", async () => {
    const email = uniqueEmail("expired-ver");
    await authPost("/sign-up/email", {
      name: "Expired Tester",
      email,
      password: "StrongPassword123!",
    });

    const expiredJwt = await new SignJWT({ email })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode(process.env.BETTER_AUTH_SECRET));

    const res = await authGet(`/verify-email?token=${encodeURIComponent(expiredJwt)}`);
    expect(res.status).toBe(401);
  });

  it("rate limits repeated verification email resends", async () => {
    const email = uniqueEmail("resend");
    await authPost("/sign-up/email", {
      name: "Resend Tester",
      email,
      password: "StrongPassword123!",
    });
    sent.length = 0;

    for (let i = 0; i < 3; i++) {
      expect(
        (await authPost("/send-verification-email", { email, callbackURL: "/verify-email?verified=1" })).status
      ).toBe(200);
    }
    expect(
      (await authPost("/send-verification-email", { email, callbackURL: "/verify-email?verified=1" })).status
    ).toBe(429);
  });
});

describe("M1 password reset & session revocation", () => {
  it("returns generic responses for unknown emails, supports single-use reset, and revokes existing sessions", async () => {
    const email = uniqueEmail("reset");
    const oldPassword = "OldPassword123!";
    const newPassword = "NewPassword456!";

    // Unknown email returns 200 generic response without sending email.
    const unknownRes = await authPost("/request-password-reset", {
      email: "does-not-exist@example.test",
      redirectTo: "/reset-password",
    });
    expect(unknownRes.status).toBe(200);
    expect(sent).toHaveLength(0);

    // Create & verify a real user.
    await authPost("/sign-up/email", { name: "Reset User", email, password: oldPassword });
    const verifyToken = extractToken(sent[0].text);
    await authGet(`/verify-email?token=${encodeURIComponent(verifyToken)}`);
    sent.length = 0;

    // Sign in to create an active session.
    const loginRes = await authPost("/sign-in/email", { email, password: oldPassword });
    expect(loginRes.status).toBe(200);
    const sessionRowBefore = await pool.query(
      `SELECT s.id FROM session s JOIN "user" u ON u.id = s."userId" WHERE u.email = $1`,
      [email]
    );
    expect(sessionRowBefore.rowCount).toBeGreaterThanOrEqual(1);

    // Request password reset from a fresh IP bucket.
    const resetIp = nextIp();
    const reqReset = await authPost(
      "/request-password-reset",
      { email, redirectTo: "/reset-password" },
      resetIp
    );
    expect(reqReset.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0].kind).toBe("password-reset");

    const resetToken = extractToken(sent[0].text);

    // Reset password succeeds and revokes all existing sessions.
    const resetRes = await authPost("/reset-password", {
      token: resetToken,
      newPassword,
    }, resetIp);
    expect(resetRes.status).toBe(200);

    const sessionRowAfter = await pool.query(
      `SELECT s.id FROM session s JOIN "user" u ON u.id = s."userId" WHERE u.email = $1`,
      [email]
    );
    expect(sessionRowAfter.rowCount).toBe(0);

    // Reusing the reset token fails (single-use).
    const reuseRes = await authPost("/reset-password", {
      token: resetToken,
      newPassword: "AnotherPassword789!",
    }, resetIp);
    expect(reuseRes.status).toBe(400);

    // Old password rejected; new password accepted.
    const checkIp = nextIp();
    expect((await authPost("/sign-in/email", { email, password: oldPassword }, checkIp)).status).toBe(401);
    expect((await authPost("/sign-in/email", { email, password: newPassword }, checkIp)).status).toBe(200);
  }, 15_000);

  it("rejects expired password reset tokens", async () => {
    const email = uniqueEmail("exp-reset");
    await authPost("/sign-up/email", { name: "Exp User", email, password: "OldPassword123!" });
    const verifyToken = extractToken(sent[0].text);
    await authGet(`/verify-email?token=${encodeURIComponent(verifyToken)}`);
    sent.length = 0;

    await authPost("/request-password-reset", { email, redirectTo: "/reset-password" });
    const resetToken = extractToken(sent[0].text);

    await pool.query(
      `UPDATE verification SET "expiresAt" = now() - interval '1 minute' WHERE identifier = $1`,
      [`reset-password:${resetToken}`]
    );

    const res = await authPost("/reset-password", {
      token: resetToken,
      newPassword: "NewPassword456!",
    });
    expect(res.status).toBe(400);
  });

  it("rate limits repeated password reset requests", async () => {
    const email = "rl-reset@example.test";
    for (let i = 0; i < 3; i++) {
      expect(
        (await authPost("/request-password-reset", { email, redirectTo: "/reset-password" })).status
      ).toBe(200);
    }
    expect(
      (await authPost("/request-password-reset", { email, redirectTo: "/reset-password" })).status
    ).toBe(429);
  });
});

describe("M1 email delivery fail-closed behavior", () => {
  it("refuses silently pretending delivery in production when email provider is missing", async () => {
    setTestEmailSink(null);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "");

    await expect(
      sendEmail({
        kind: "verification",
        to: "test@example.test",
        subject: "Test",
        html: "<p>Test</p>",
        text: "Test",
      })
    ).rejects.toThrow(/not configured/i);

    vi.unstubAllEnvs();
  });

  it("returns identical generic 200 responses for registered and unregistered emails when delivery fails", async () => {
    const email = uniqueEmail("enum-guard");
    await authPost("/sign-up/email", {
      name: "Enum User",
      email,
      password: "StrongPassword123!",
    });
    const verifyToken = extractToken(sent[0].text);
    await authGet(`/verify-email?token=${encodeURIComponent(verifyToken)}`);

    // Force email delivery failure (simulating Resend outage).
    setTestEmailSink(async () => {
      throw new EmailDeliveryError("Could not send email right now.");
    });

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const registeredRes = await authPost(
      "/request-password-reset",
      { email, redirectTo: "/reset-password" },
      nextIp()
    );
    const unknownRes = await authPost(
      "/request-password-reset",
      { email: "definitely-missing@example.test", redirectTo: "/reset-password" },
      nextIp()
    );

    expect(registeredRes.status).toBe(200);
    expect(unknownRes.status).toBe(200);
    expect(await registeredRes.json()).toEqual(await unknownRes.json());

    // Sanitized operational error logged, never containing email or reset tokens.
    expect(errSpy).toHaveBeenCalled();
    const logged = errSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("EmailDeliveryError");
    expect(logged).not.toContain(email);
    expect(logged).not.toContain("token");
    errSpy.mockRestore();
  }, 15_000);

  it("passes a 10s AbortSignal timeout to Resend and handles timeouts and provider errors safely", async () => {
    setTestEmailSink(null);
    vi.stubEnv("RESEND_API_KEY", "re_dummy_test_only_not_real");
    vi.stubEnv("EMAIL_FROM", "CoSpace <no-reply@example.test>");

    // Timeout error
    const timeoutErr = new Error("The operation timed out.");
    timeoutErr.name = "TimeoutError";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(timeoutErr);
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendEmail({
        kind: "password-reset",
        to: "user@example.test",
        subject: "Reset",
        html: "<p>https://example.test/reset?token=SECRET</p>",
        text: "https://example.test/reset?token=SECRET",
      })
    ).rejects.toThrow("Could not send email right now.");

    const init = fetchSpy.mock.calls[0]?.[1];
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(errSpy.mock.calls.flat().join(" ")).toContain("timed out");
    expect(errSpy.mock.calls.flat().join(" ")).not.toContain("SECRET");
    expect(errSpy.mock.calls.flat().join(" ")).not.toContain("re_dummy_test_only_not_real");

    // Provider HTTP error
    fetchSpy.mockResolvedValueOnce(new Response("secret error body", { status: 503 }));
    errSpy.mockClear();

    await expect(
      sendEmail({
        kind: "verification",
        to: "user@example.test",
        subject: "Verify",
        html: "<p>https://example.test/verify?token=SECRET2</p>",
        text: "https://example.test/verify?token=SECRET2",
      })
    ).rejects.toThrow("Could not send email right now.");

    const providerLog = errSpy.mock.calls.flat().join(" ");
    expect(providerLog).toContain("HTTP 503");
    expect(providerLog).not.toContain("secret error body");
    expect(providerLog).not.toContain("SECRET2");

    fetchSpy.mockRestore();
    errSpy.mockRestore();
    vi.unstubAllEnvs();
  });
});

describe("M1 BETTER_AUTH_SECRET production validation", () => {
  it("rejects missing, short, and placeholder secrets in production without leaking values", () => {
    expect(() => validateBetterAuthSecret({ NODE_ENV: "production" })).toThrow(/must be set/i);

    const short = "too-short-secret-123";
    expect(() =>
      validateBetterAuthSecret({ NODE_ENV: "production", BETTER_AUTH_SECRET: short })
    ).toThrow(/32 characters/i);
    try {
      validateBetterAuthSecret({ NODE_ENV: "production", BETTER_AUTH_SECRET: short });
    } catch (e) {
      expect((e as Error).message).not.toContain(short);
    }

    const placeholder = "replace-with-long-random-secret-0123456789";
    expect(() =>
      validateBetterAuthSecret({ NODE_ENV: "production", BETTER_AUTH_SECRET: placeholder })
    ).toThrow(/placeholder/i);
    try {
      validateBetterAuthSecret({ NODE_ENV: "production", BETTER_AUTH_SECRET: placeholder });
    } catch (e) {
      expect((e as Error).message).not.toContain(placeholder);
    }

    const valid = "a".repeat(32);
    expect(validateBetterAuthSecret({ NODE_ENV: "production", BETTER_AUTH_SECRET: valid })).toBe(valid);

    // Development and test remain usable.
    expect(validateBetterAuthSecret({ NODE_ENV: "development" })).toBeUndefined();
    expect(validateBetterAuthSecret({ NODE_ENV: "test" })).toBeUndefined();
  });
});

describe("M1 Google OAuth compatibility", () => {
  it("keeps Google OAuth initiation working and enforces requireLocalEmailVerified", async () => {
    const res = await authPost("/sign-in/social", {
      provider: "google",
      callbackURL: "/workspaces",
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(typeof data.url).toBe("string");
    expect(data.url).toContain("accounts.google.com");

    expect(testAuth.options.account?.accountLinking?.requireLocalEmailVerified).toBe(true);
    expect(testAuth.options.account?.accountLinking?.trustedProviders).toContain("google");
  });
});
