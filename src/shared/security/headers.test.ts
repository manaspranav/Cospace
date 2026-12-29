import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  buildStaticSecurityHeaders,
  HSTS_HEADER_VALUE,
} from "./headers";

describe("security headers (L7)", () => {
  it("emits HSTS only in production and preserves baseline headers in both environments", () => {
    const prod = buildStaticSecurityHeaders({ isDev: false });
    const dev = buildStaticSecurityHeaders({ isDev: true });

    expect(prod).toContainEqual({
      key: "Strict-Transport-Security",
      value: HSTS_HEADER_VALUE,
    });
    expect(dev.find((h) => h.key === "Strict-Transport-Security")).toBeUndefined();

    for (const set of [prod, dev]) {
      expect(set).toContainEqual({ key: "X-Content-Type-Options", value: "nosniff" });
      expect(set).toContainEqual({ key: "X-Frame-Options", value: "DENY" });
      expect(set).toContainEqual({
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
      });
      expect(set.find((h) => h.key === "Permissions-Policy")?.value).toContain(
        "camera=(self), microphone=(self)"
      );
    }
  });

  it("builds a strict nonce-based CSP in production without unsafe-inline or unsafe-eval scripts", () => {
    const csp = buildContentSecurityPolicy({ isDev: false, nonce: "test-nonce-123" });
    expect(csp).toContain("script-src 'self' 'nonce-test-nonce-123' 'strict-dynamic'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("connect-src 'self' https://*.livekit.cloud wss://*.livekit.cloud");
    expect(csp).toContain("media-src 'self' blob:");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("keeps local development CSP usable without forcing HTTPS upgrades", () => {
    const csp = buildContentSecurityPolicy({ isDev: true, nonce: "dev-nonce" });
    expect(csp).toContain("script-src 'self' 'nonce-dev-nonce' 'strict-dynamic' 'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
});
