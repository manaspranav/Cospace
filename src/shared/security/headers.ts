export type SecurityHeader = { key: string; value: string };

export const HSTS_HEADER_VALUE = "max-age=31536000; includeSubDomains";

// Builds a strict per-request Content-Security-Policy compatible with Next.js 16,
// Better Auth + Google OAuth (top-level redirects), LiveKit Cloud (HTTPS + WSS),
// and the collaborative whiteboard (inline SVG, data/blob images).
//
// - In production: `script-src` uses a per-request cryptographic nonce +
//   `'strict-dynamic'` (NO `'unsafe-inline'`, NO `'unsafe-eval'`).
// - `style-src` retains `'unsafe-inline'` because React inline style attributes
//   and Tailwind runtime styles require it.
// - In development: `'unsafe-eval'` is permitted for React debugging/HMR and
//   `upgrade-insecure-requests` is omitted so http://localhost works cleanly.
export function buildContentSecurityPolicy(options: {
  isDev: boolean;
  nonce?: string;
}): string {
  const { isDev, nonce } = options;

  const scriptSrc = nonce
    ? `'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`
    : `'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`;

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self' https://*.livekit.cloud wss://*.livekit.cloud",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

// Baseline security headers applied across all routes via next.config.ts.
// Per-request nonce CSP for HTML pages is set in src/proxy.ts so API downloads
// can supply stricter headers (e.g. `Content-Security-Policy: sandbox`).
export function buildStaticSecurityHeaders(options: {
  isDev: boolean;
}): SecurityHeader[] {
  return [
    ...(options.isDev
      ? []
      : [{ key: "Strict-Transport-Security", value: HSTS_HEADER_VALUE }]),
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(self), microphone=(self), geolocation=()",
    },
  ];
}
