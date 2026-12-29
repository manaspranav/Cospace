import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { buildPoolConfig } from "./pool";
import { isLocalDatabase, isLocalHostname } from "./pool-config.mjs";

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

  it("applies custom pool overrides", () => {
    const cfg = buildPoolConfig({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://app:pw@10.0.0.5:5432/cospace",
      DATABASE_POOL_MAX: "12",
      DATABASE_CONNECT_TIMEOUT_MS: "5000",
      DATABASE_IDLE_TIMEOUT_MS: "15000",
      DATABASE_STATEMENT_TIMEOUT_MS: "20000",
    });

    expect(cfg.ssl).toEqual({ rejectUnauthorized: true });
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

describe("production database TLS cannot be weakened", () => {
  const base = "postgresql://app:s3cret@db.example:5432/cospace";
  const prod = (query = "", extra: Record<string, string> = {}) => ({
    NODE_ENV: "production",
    DATABASE_URL: `${base}${query}`,
    ...extra,
  });
  // What `pg` will really use, after it has parsed the connection string.
  const effectiveSsl = (env: Record<string, string>) =>
    (new Client(buildPoolConfig(env)) as unknown as { connectionParameters: { ssl: unknown } })
      .connectionParameters.ssl;

  it("rejects DATABASE_SSL_MODE=disable", () => {
    expect(() => buildPoolConfig(prod("", { DATABASE_SSL_MODE: " Disable " }))).toThrow(
      /DATABASE_SSL_MODE=disable/
    );
  });

  it.each([
    "?sslmode=disable",
    "?sslmode=no-verify",
    "?sslmode=prefer",
    "?sslmode=allow",
    "?sslmode=require&sslmode=disable",
    "?ssl=false",
    "?ssl=0",
    "?ssl=no-verify",
  ])("rejects %s without echoing the URL", (query) => {
    let message = "";
    try {
      buildPoolConfig(prod(query));
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/Insecure database TLS/);
    expect(message).not.toContain("s3cret");
  });

  it.each([
    "?sslmode=require",
    "?sslmode=verify-ca",
    "?sslmode=verify-full",
    "?uselibpqcompat=true&sslmode=require",
    "?ssl=true",
    "?sslnegotiation=direct",
  ])("keeps full verification and the custom CA with %s", (query) => {
    expect(effectiveSsl(prod(query, { DATABASE_CA_CERT: "test-ca" }))).toEqual({
      rejectUnauthorized: true,
      ca: "test-ca",
    });
  });

  it("keeps unrelated URL parameters", () => {
    const cfg = buildPoolConfig(prod("?sslmode=require&application_name=cospace"));
    expect(cfg.connectionString).toBe(`${base}?application_name=cospace`);
  });

  it("still loads certificate files named in the URL", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "tls-"));
    try {
      const file = (name: string) => {
        const full = path.join(dir, name);
        writeFileSync(full, name);
        return encodeURIComponent(full);
      };
      const query = `?sslrootcert=${file("ca")}&sslcert=${file("cert")}&sslkey=${file("key")}`;
      expect(buildPoolConfig(prod(query)).ssl).toEqual({
        rejectUnauthorized: true,
        ca: "ca",
        cert: "cert",
        key: "key",
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("leaves development connections as they were", () => {
    const url = `${base}?sslmode=disable`;
    const cfg = buildPoolConfig({
      NODE_ENV: "development",
      DATABASE_URL: url,
      DATABASE_SSL_MODE: "disable",
    });
    expect(cfg.connectionString).toBe(url);
    expect(cfg.ssl).toBeUndefined();
  });

  it("does not fail a build that has no DATABASE_URL", () => {
    expect(() => buildPoolConfig({ NODE_ENV: "production" })).not.toThrow();
  });
});

describe("isLocalDatabase", () => {
  it.each([
    "postgres://u:p@localhost:5432/db",
    "postgresql://u:p@127.0.0.1/db",
    "postgresql://u:p@[::1]:5432/db",
    "postgresql:///db?host=::1",
    "postgresql:///db?host=localhost",
    "postgresql:///db?host=/var/run/postgresql",
    "postgresql://%2Fvar%2Frun%2Fpostgresql/db",
    "socket:/var/run/postgresql?db=cospace",
  ])("treats %s as local", (url) => {
    expect(isLocalDatabase(url, {})).toBe(true);
    // `pg` must agree that the host is this machine.
    const { host } = new Client({ connectionString: url });
    expect(host.startsWith("/") || isLocalHostname(host)).toBe(true);
  });

  it.each([
    "postgresql://u:p@db.example/db",
    "postgresql://u:p@localhost/db?host=db.example",
    "postgresql://u:p@db.example/db?host=localhost",
    "postgresql://u:p@localhost/db?host=localhost&host=db.example",
    "postgresql://u:p@localhost/db?host=db.example&host=localhost",
    "postgresql://u:p@localhost/db?host=localhost&host=localhost",
    "postgresql://u:p@localhost/db?host=db.example&host=",
    "postgresql://u:p@localhost/db?host=localhost&%68ost=db.example",
    "postgresql:///db?host=localhost,db.example",
    "postgresql://u:p@[2001:db8::1]/db",
    "socket://db.example/var/run/postgresql",
    "socket:/var/run/postgresql?host=db.example",
    "db.example:5432/cospace",
    "localhost:5432/cospace",
    "mysql://localhost/db",
    " postgresql://localhost/db",
    "postgresql://localhost/my db",
    "postgresql://[::1/db",
    "postgresql://%zz/db",
    "not a url",
    "",
  ])("does not treat %j as local", (url) => {
    expect(isLocalDatabase(url, {})).toBe(false);
  });

  it("uses PGHOST only when the string names no host", () => {
    expect(isLocalDatabase("postgresql:///db", { PGHOST: "db.example" })).toBe(false);
    expect(isLocalDatabase("postgresql:///db", {})).toBe(true);
  });

  it("keeps TLS verification on for duplicate hosts in production", () => {
    const DATABASE_URL = "postgresql://u:p@localhost/db?host=localhost&host=db.example";
    expect(buildPoolConfig({ NODE_ENV: "production", DATABASE_URL }).ssl).toEqual({
      rejectUnauthorized: true,
    });
  });
});

describe("loopback spellings", () => {
  it("do not relax TLS for scripts", () => {
    for (const host of ["127.1", "0.0.0.0", "[::ffff:127.0.0.1]"]) {
      expect(isLocalDatabase(`postgresql://u:p@${host}/db`, {})).toBe(false);
    }
  });
});
