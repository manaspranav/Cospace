# Security

CoSpace applies layered security across authentication, authorization, HTTP headers, input validation, rate limiting, and static module boundaries.

## Secrets & Environment Variables

- All environment variables listed in `.env.example` are **server-only**.
- Zero secrets use the `NEXT_PUBLIC_` prefix, preventing credentials from entering browser JavaScript bundles.
- `.env.local` is gitignored and read only by the server process (or `tests/setup.ts` for `DATABASE_URL_TEST`).
- Server-side env access is centralized in `src/backend/config/env.ts` using getter functions so runtime values are never accidentally baked into client bundles or stale module constants.

## Authentication & Sessions

- Managed by **Better Auth** (`src/backend/auth/auth.ts`) with email/password and Google OAuth.
- Database-backed auth rate limiting is enabled (`storage: "database"`), throttling brute-force sign-in/sign-up attempts across server instances.
- Post-login redirects are validated by `src/shared/security/redirect.ts` to prevent open-redirect attacks.

## Authorization

- Every protected API route checks `auth.api.getSession` and verifies workspace membership/role via `src/backend/services/`.
- Outsiders receive `404` on private/non-member room endpoints so room existence is not leaked.
- Owner-only operations (rename, archive/restore, permanent deletion, invitations, access controls, meeting rules) are strictly enforced server-side.
- Archived workspaces reject new members (`410`) while preserving owner archive access and saved data; permanently deleted workspaces return `404` and invalidate invitations.

## HTTP & Input Protections

- **Origin Validation:** `rejectUntrustedOrigin` (`src/backend/security/request.ts`) blocks state-changing cross-origin browser requests (`403`).
- **Bounded Bodies:** `readLimitedBytes` counts bytes as they arrive and stops at the route's limit (`413`), with or without `Content-Length`. Uploads, board saves and `readJsonBody` use it; `readJsonBody` also rejects malformed JSON (`400`). Better Auth's `/api/auth/*` routes read their own bodies, so also set a request size limit at the hosting proxy.
- **Zod Validation:** All room, board, chart, and reaction inputs are validated strictly before persistence.
- **Rate Limiting:** `src/backend/security/rate-limit.ts` enforces atomic database-backed request limits (`429`).
- **Token Hashing:** Invitation tokens are cryptographically generated and stored hashed (`src/backend/security/invite-token.ts`).
- **Security Headers (`next.config.ts`):** `Content-Security-Policy` (restricting `connect-src` to `'self'` and `*.livekit.cloud`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

## Frontend / Backend Import Guardrails

ESLint `no-restricted-imports` rules in `eslint.config.mjs` fail CI/lint if:
- `src/frontend/**` imports `@/backend/**`, `pg`, `livekit-server-sdk`, server `better-auth`, or `node:*`.
- `src/shared/**` imports `@/backend/**`, `@/frontend/**`, `pg`, `react`, or `node:*`.
- `src/app/api/**` imports `pg` or `@/backend/db/**` directly.
