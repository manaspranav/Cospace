import { NextResponse, type NextRequest } from "next/server";
import { buildContentSecurityPolicy } from "@/shared/security/headers";

const isDev = process.env.NODE_ENV === "development";

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

// Next.js 16 proxy attaching a fresh per-request CSP nonce to every HTML page
// response. RootLayout reads `x-nonce` via `headers()` so Next.js automatically
// stamps its own framework/hydration <script> tags with the matching nonce.
export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const csp = buildContentSecurityPolicy({ isDev, nonce });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    // Apply nonce CSP to HTML page navigations only — skip API routes (downloads
    // set their own sandbox CSP), static assets, images, and prefetches.
    {
      source:
        "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff2?)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
