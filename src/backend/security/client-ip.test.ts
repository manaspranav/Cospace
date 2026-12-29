import { describe, expect, it, vi } from "vitest";
import { requireClientIp } from "./client-ip";

function run(env: Record<string, string>, headers: Record<string, string> = {}) {
  const handler = vi.fn(async () => new Response("ok"));
  const request = new Request("https://app.example/api/auth/sign-in/email", {
    method: "POST",
    headers,
  });
  return requireClientIp(handler, env)(request).then((response) => ({
    status: response.status,
    reached: handler.mock.calls.length > 0,
  }));
}

const single = { NODE_ENV: "production", TRUSTED_IP_HEADER: "x-real-ip" };
const chain = {
  NODE_ENV: "production",
  TRUSTED_IP_HEADER: "x-forwarded-for",
  TRUSTED_PROXY_CIDRS: "10.0.0.10",
};

describe("requireClientIp", () => {
  it.each<[string, Record<string, string>, Record<string, string>]>([
    ["nothing is configured", { NODE_ENV: "production" }, { "x-forwarded-for": "203.0.113.1" }],
    ["the header is missing", single, {}],
    ["only an untrusted header is sent", single, { "x-forwarded-for": "203.0.113.1" }],
    ["the value is not an IP", single, { "x-real-ip": "banana" }],
    ["the header holds a list", single, { "x-real-ip": "203.0.113.1, 203.0.113.2" }],
    ["the chain is only proxies", chain, { "x-forwarded-for": "10.0.0.10" }],
  ])("refuses a production request when %s", async (_case, env, headers) => {
    expect(await run(env, headers)).toEqual({ status: 503, reached: false });
  });

  it.each<[Record<string, string>, Record<string, string>]>([
    [single, { "x-real-ip": "203.0.113.1" }],
    [single, { "x-real-ip": "2001:db8::1" }],
    [chain, { "x-forwarded-for": "203.0.113.1, 10.0.0.10" }],
  ])("lets an identified client through", async (env, headers) => {
    expect(await run(env, headers)).toEqual({ status: 200, reached: true });
  });

  it("does not require a proxy in development", async () => {
    expect(await run({ NODE_ENV: "development" })).toEqual({ status: 200, reached: true });
  });
});
