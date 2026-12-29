import { Client } from "pg";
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

describe("validateProductionEnv database host", () => {
  const validate = (DATABASE_URL: string, extra: Record<string, string> = {}) => () =>
    validateProductionEnv(validProdEnv({ DATABASE_URL, ...extra }));

  it.each([
    "postgresql://app:pw@db.example/cospace?host=localhost",
    "postgresql://app:pw@db.example/cospace?host=127.0.0.1",
    "postgresql://app:pw@db.example/cospace?host=::1",
    "postgresql://app:pw@db.example/cospace?host=/var/run/postgresql",
    "postgresql://%2Fvar%2Frun%2Fpostgresql/cospace",
    "postgresql://app:pw@localhost/cospace?host=",
    "postgresql:///cospace",
  ])("rejects the local database %s", (url) => {
    expect(validate(url)).toThrow(/DATABASE_URL must not point to localhost/);
  });

  it.each([
    "postgresql://app:pw@db.example/cospace?host=localhost&host=db.example",
    "postgresql://app:pw@db.example/cospace?host=db.example&host=localhost",
    "postgresql://app:pw@db.example/cospace?host=db.example&host=db.example",
    "postgresql://app:pw@db.example/cospace?host=localhost,db.example",
  ])("rejects the ambiguous host in %s", (url) => {
    expect(validate(url)).toThrow(/DATABASE_URL must name a single database host/);
  });

  it.each([
    "postgresql:db.example",
    "postgresql://app:pw@localhost/my db",
    "postgresql://%zz/cospace",
    "mysql://app:pw@db.example/cospace",
  ])("rejects the malformed URL %s", (url) => {
    expect(validate(url)).toThrow(/DATABASE_URL must (be a valid|use postgres)/);
  });

  it.each([
    "postgresql://app:pw@db.example/cospace",
    "postgres://app:pw@10.0.0.5:5432/cospace?sslmode=require",
    "postgresql://app:pw@[2001:db8::1]/cospace",
    "postgresql://app:pw@localhost/cospace?host=db.example",
    "postgresql:///cospace?host=db.example",
  ])("accepts the remote database %s", (url) => {
    expect(validate(url)).not.toThrow();
  });

  it("uses PGHOST when the URL names no host", () => {
    expect(validate("postgresql:///cospace", { PGHOST: "db.example" })).not.toThrow();
  });

  it("does not repeat the connection string in errors", () => {
    expect(validate("postgresql://app:s3cret@db.example/cospace?host=localhost")).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("s3cret") })
    );
  });
});

describe("validateProductionEnv agrees with pg", () => {
  const validate = (DATABASE_URL: string, extra: Record<string, string> = {}) => () =>
    validateProductionEnv(validProdEnv({ DATABASE_URL, ...extra }));

  // pg reads these differently from `new URL`, so what was checked is not what connects.
  it.each([
    "postgresql://app:100%@localhost/cospace?h%6Fst=db.example",
    "postgresql://app:pw@localhost/cospace?h%6Fst=db.example&application_name=%zz",
    " postgresql://app:pw@db.example/cospace",
    "postgresql://app:pw@db.example/cospace ",
  ])("rejects %j", (url) => {
    expect(validate(url)).toThrow(/DATABASE_URL must be a valid/);
  });

  it.each(["127.1", "127.0.0.2", "2130706433", "0x7f000001", "0.0.0.0", "localhost.", "::ffff:127.0.0.1", "0:0:0:0:0:0:0:1", "::"])(
    "rejects the loopback spelling %s",
    (host) => {
      const url = `postgresql://app:pw@db.example/cospace?host=${host}`;
      expect(new Client({ connectionString: url }).host).toBe(host);
      expect(validate(url)).toThrow(/must not point to localhost/);
      expect(validate("postgresql:///cospace", { PGHOST: host })).toThrow(/must not point to localhost/);
    }
  );

  it.each([
    "postgresql://app:pw@127.1/cospace",
    "postgresql://app:pw@[::ffff:127.0.0.1]/cospace",
    "postgresql://app:pw@localhost/cospace?host=",
    "postgresql://app:pw@localhost/cospace?Host=db.example",
    "postgresql://app:pw@localhost/cospace?hostaddr=203.0.113.5",
  ])("rejects %s", (url) => {
    expect(validate(url)).toThrow(/must not point to localhost/);
  });

  it.each([
    "postgresql://app:p%25w%40@db.example/cospace",
    "postgresql://app:pw@db.example/cospace?h%6Fst=db2.example",
    "postgresql://app:pw@db.example/cospace?host=db%32.example",
    "postgresql://app:pw@128.0.0.1/cospace",
  ])("accepts %s, which pg reads as remote", (url) => {
    expect(validate(url)).not.toThrow();
    expect(new Client({ connectionString: url }).host).toMatch(/^(db2?\.example|128\.0\.0\.1)$/);
  });
});
