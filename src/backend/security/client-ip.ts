import "@/backend/security/server-only";
import { getIPFromHeader } from "@better-auth/core/utils/ip";
import { resolveProxyIpConfig } from "@/backend/config/proxy";

// Better Auth counts every request whose client IP it cannot determine in ONE
// shared rate-limit bucket per path, so a single visitor could use up everyone's
// login attempts. In production such requests are refused before they reach it.

type Handler = (request: Request) => Promise<Response>;

let warned = false;

export function requireClientIp(
  handler: Handler,
  env: Record<string, string | undefined> = process.env
): Handler {
  return async (request) => {
    if (env.NODE_ENV !== "production") return handler(request);

    // Same headers and parsing that Better Auth uses for its rate limiter.
    const { ipAddressHeaders, trustedProxies, ipv6Subnet } = resolveProxyIpConfig(env);
    const identified = ipAddressHeaders.some((name) => {
      const value = request.headers.get(name);
      return value !== null && getIPFromHeader(value, { trustedProxies, ipv6Subnet }) !== null;
    });
    if (identified) return handler(request);

    if (!warned) {
      warned = true;
      console.error(
        "[auth] Request refused: no trusted client IP. Check TRUSTED_IP_HEADER, TRUSTED_PROXY_CIDRS and the reverse proxy."
      );
    }
    return Response.json(
      { message: "Sign-in is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  };
}
