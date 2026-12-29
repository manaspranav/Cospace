import { describe, expect, it } from "vitest";
import { validateProductionEnv } from "./env";

function validProdEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    NODE_ENV: "production",
    DATABASE_URL: "postgresql://cospace_app:supersecret@db.internal.example:5432/cospace?sslmode=verify-full",
    BETTER_AUTH_URL: "https://app.cospace.example",
    BETTER_AUTH_SECRET: "a".repeat(48),
    GOOGLE_CLIENT_ID: "123456.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "gocspx-real-style-secret",
    RESEND_API_KEY: "re_live_example_key_12345",
    EMAIL_FROM: "CoSpace <no-reply@mail.cospace.example>",
    TRUSTED_IP_HEADER: "x-real-ip",
    ...overrides,
  };
}

describe("validateProductionEnv (L8)", () => {
  it("accepts a complete valid production configuration and keeps dev/test usable", () => {
    expect(() => validateProductionEnv(validProdEnv())).not.toThrow();
    expect(() =>
      validateProductionEnv(
        validProdEnv({
          LIVEKIT_URL: "wss://cospace.livekit.cloud",
          LIVEKIT_API_KEY: "lk_key",
          LIVEKIT_API_SECRET: "lk_secret",
          MAX_WORKSPACE_CHAT_FILE_BYTES: "52428800",
          DATABASE_POOL_MAX: "25",
          DATABASE_SSL_MODE: "verify-full",
        })
      )
    ).not.toThrow();

    // Non-production environments remain usable without production vars.
    expect(() => validateProductionEnv({ NODE_ENV: "development" })).not.toThrow();
    expect(() => validateProductionEnv({ NODE_ENV: "test" })).not.toThrow();
  });

  it("rejects insecure localhost URLs, non-HTTPS auth URL, and missing required vars", () => {
    expect(() =>
      validateProductionEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgres://user:pass@localhost:5432/cospace",
        BETTER_AUTH_URL: "http://localhost:3000",
      })
    ).toThrow(/DATABASE_URL must not point to localhost[\s\S]*BETTER_AUTH_URL must use https:\/\//);
  });

  it("never echoes secret values in thrown errors", () => {
    const secretVal = "short-leaked-value";
    let message = "";
    try {
      validateProductionEnv(
        validProdEnv({
          BETTER_AUTH_SECRET: secretVal,
          GOOGLE_CLIENT_SECRET: "your-google-client-secret-LEAK",
        })
      );
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("BETTER_AUTH_SECRET");
    expect(message).toContain("GOOGLE_CLIENT_SECRET");
    expect(message).not.toContain(secretVal);
    expect(message).not.toContain("LEAK");
  });

  it("rejects incomplete LiveKit config, ws:// in production, and invalid numeric limits", () => {
    expect(() =>
      validateProductionEnv(
        validProdEnv({
          LIVEKIT_URL: "wss://cospace.livekit.cloud",
          MAX_WORKSPACE_IMAGE_BYTES: "0",
          BOARD_DELETION_RETENTION_DAYS: "ninety",
          DATABASE_SSL_MODE: "allow-insecure",
        })
      )
    ).toThrow(
      /DATABASE_SSL_MODE[\s\S]*LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET[\s\S]*MAX_WORKSPACE_IMAGE_BYTES[\s\S]*BOARD_DELETION_RETENTION_DAYS/
    );

    expect(() =>
      validateProductionEnv(
        validProdEnv({
          LIVEKIT_URL: "ws://localhost:7880",
          LIVEKIT_API_KEY: "k",
          LIVEKIT_API_SECRET: "s",
        })
      )
    ).toThrow(/LIVEKIT_URL must use wss:\/\//);
  });

  it("rejects disabled or weakened database TLS", () => {
    expect(() =>
      validateProductionEnv(validProdEnv({ DATABASE_SSL_MODE: "disable" }))
    ).toThrow(/DATABASE_SSL_MODE=disable is not allowed/);

    expect(() =>
      validateProductionEnv(
        validProdEnv({
          DATABASE_URL: "postgresql://app:pw@db.internal.example/cospace?sslmode=no-verify",
        })
      )
    ).toThrow(/sslmode must be require, verify-ca or verify-full/);
  });

  it("requires a valid trusted proxy setting in production", () => {
    for (const value of [undefined, "", "   "]) {
      expect(() =>
        validateProductionEnv(validProdEnv({ TRUSTED_IP_HEADER: value }))
      ).toThrow(/TRUSTED_IP_HEADER must be set/);
    }
    expect(() =>
      validateProductionEnv(validProdEnv({ TRUSTED_IP_HEADER: "x-real-ip, x-forwarded-for" }))
    ).toThrow(/Invalid TRUSTED_IP_HEADER/);
    expect(() =>
      validateProductionEnv(validProdEnv({ TRUSTED_PROXY_CIDRS: "not-a-cidr" }))
    ).toThrow(/Invalid TRUSTED_PROXY_CIDRS/);
  });

  it("reuses trusted proxy validation for x-forwarded-for without CIDRs", () => {
    expect(() =>
      validateProductionEnv(validProdEnv({ TRUSTED_IP_HEADER: "x-forwarded-for" }))
    ).toThrow(/TRUSTED_PROXY_CIDRS/);
  });
});
