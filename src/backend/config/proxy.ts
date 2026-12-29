import "@/backend/security/server-only";
import { findInvalidTrustedProxies } from "@better-auth/core/utils/ip";

const HEADER_NAME = /^[a-z0-9-]+$/;

export type ProxyIpConfig = {
  ipAddressHeaders: string[];
  trustedProxies?: string[];
  ipv6Subnet: number;
  mode: "trusted-header" | "trusted-proxy-chain" | "fail-closed";
};

// Reads and validates trusted reverse-proxy settings for Better Auth IP resolution.
//
// Security contract (M2):
// - Never trusts arbitrary X-Forwarded-For headers by default.
// - Never invents trusted proxy IPs when none are configured.
// - Throws immediately on malformed TRUSTED_IP_HEADER / TRUSTED_PROXY_CIDRS, or
//   if production enables X-Forwarded-For without explicit TRUSTED_PROXY_CIDRS.
// - When unconfigured, returns `ipAddressHeaders: []` so forwarded headers are
//   ignored. In production, startup validation rejects this and the auth route
//   refuses requests with no client IP (see security/client-ip.ts).
export function resolveProxyIpConfig(
  env: Record<string, string | undefined> = process.env
): ProxyIpConfig {
  const isProd = env.NODE_ENV === "production";
  const rawHeader = env.TRUSTED_IP_HEADER?.trim().toLowerCase() ?? "";
  const rawProxies = env.TRUSTED_PROXY_CIDRS?.trim() ?? "";

  if (rawHeader && (!HEADER_NAME.test(rawHeader) || rawHeader.includes(","))) {
    throw new Error(
      `Invalid TRUSTED_IP_HEADER "${rawHeader}". Expected a single lowercase HTTP header name such as "cf-connecting-ip" or "x-forwarded-for".`
    );
  }

  const trustedProxies = rawProxies
    ? rawProxies
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean)
    : [];

  if (trustedProxies.length > 0) {
    const invalid = findInvalidTrustedProxies(trustedProxies);
    if (invalid.length > 0) {
      throw new Error(
        `Invalid TRUSTED_PROXY_CIDRS entries: ${invalid.join(", ")}. Provide valid IPv4/IPv6 addresses or CIDR ranges.`
      );
    }
  }

  // Unconfigured: fail closed (never trust spoofable X-Forwarded-For).
  if (!rawHeader) {
    return {
      ipAddressHeaders: [],
      ipv6Subnet: 64,
      mode: "fail-closed",
    };
  }

  // Multi-hop X-Forwarded-For without trusted proxy hops is unsafe in production.
  if (rawHeader === "x-forwarded-for" && trustedProxies.length === 0) {
    if (isProd) {
      throw new Error(
        "TRUSTED_IP_HEADER=x-forwarded-for requires TRUSTED_PROXY_CIDRS in production so spoofed leftmost addresses cannot bypass rate limiting."
      );
    }
    return {
      ipAddressHeaders: [rawHeader],
      ipv6Subnet: 64,
      mode: "trusted-header",
    };
  }

  if (trustedProxies.length > 0) {
    return {
      ipAddressHeaders: [rawHeader],
      trustedProxies,
      ipv6Subnet: 64,
      mode: "trusted-proxy-chain",
    };
  }

  return {
    ipAddressHeaders: [rawHeader],
    ipv6Subnet: 64,
    mode: "trusted-header",
  };
}
