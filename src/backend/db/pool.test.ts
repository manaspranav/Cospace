import { describe, expect, it } from "vitest";
import { buildPoolConfig } from "./pool";

describe("buildPoolConfig (L9)", () => {
  it("enforces TLS with rejectUnauthorized: true and timeouts in production", () => {
    const cfg = buildPoolConfig({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://app:pw@db.example:5432/cospace",
      DATABASE_CA_CERT: "-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----",
    });

    expect(cfg.ssl).toEqual({
      rejectUnauthorized: true,
      ca: "-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----",
    });
    expect(cfg.max).toBe(20);
    expect(cfg.connectionTimeoutMillis).toBe(10_000);
    expect(cfg.idleTimeoutMillis).toBe(30_000);
    expect(cfg.statement_timeout).toBe(30_000);
  });

  it("respects explicit DATABASE_SSL_MODE=disable and custom pool overrides", () => {
    const cfg = buildPoolConfig({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://app:pw@10.0.0.5:5432/cospace",
      DATABASE_SSL_MODE: "disable",
      DATABASE_POOL_MAX: "12",
      DATABASE_CONNECT_TIMEOUT_MS: "5000",
      DATABASE_IDLE_TIMEOUT_MS: "15000",
      DATABASE_STATEMENT_TIMEOUT_MS: "20000",
    });

    expect(cfg.ssl).toBeUndefined();
    expect(cfg.max).toBe(12);
    expect(cfg.connectionTimeoutMillis).toBe(5000);
    expect(cfg.idleTimeoutMillis).toBe(15000);
    expect(cfg.statement_timeout).toBe(20000);
  });

  it("keeps local development and test pools usable without mandatory TLS", () => {
    const cfg = buildPoolConfig({
      NODE_ENV: "test",
      DATABASE_URL: "postgres://postgres:pw@127.0.0.1:5432/cospace_test",
    });

    expect(cfg.ssl).toBeUndefined();
    expect(cfg.max).toBe(10);
    expect(cfg.connectionTimeoutMillis).toBe(10_000);
  });
});
