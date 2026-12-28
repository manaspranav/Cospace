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
- **Rate Limiting:** `src/backend/security/rate-limit.ts` enforces atomic database-backed per-minute request limits (`429` with `Retry-After`) sharing Better Auth's 1-minute cleanup window. All limits live in `RATE_LIMITS`:
  - Room/invite/member lifecycle: create room (`10`), accept invite (`10`), create invite (`10`), revoke invite (`20`), rename (`15`), delete (`10`), access (`30`), archive (`15`), restore (`15`), remove member (`20`), leave (`15`), join-request decision (`30`).
  - Chat: message (`30`), file upload (`10`), read receipt (`60`).
  - Board: autosave PUT (`120` — fits 500 ms debounce + multiple tabs), background PATCH (`30`), image upload (`20`).
  - Presence & meetings: presence ping (`60` — 3 s interval × up to 3 tabs), reaction (`30`), meeting token (`20`), meeting keep-alive (`60` — 4 s interval × up to 4 tabs), meeting decline (`20`), meeting rules (`30`).
  - Polling `GET` endpoints are intentionally not write-rate-limited.
- **Storage Quotas:** Per-workspace cumulative quotas prevent storage exhaustion — **50 MiB** for chat attachments (`MAX_WORKSPACE_CHAT_FILE_BYTES`) and **100 MiB** for whiteboard images (`MAX_WORKSPACE_IMAGE_BYTES`). Both lock the workspace row `FOR UPDATE` so concurrent uploads cannot bypass limits.
- **Token Hashing:** Invitation tokens are cryptographically generated and stored hashed (`src/backend/security/invite-token.ts`).
- **Security Headers (`next.config.ts`):** `Content-Security-Policy` (restricting `connect-src` to `'self'` and `*.livekit.cloud`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

## Frontend / Backend Import Guardrails

ESLint `no-restricted-imports` rules in `eslint.config.mjs` fail CI/lint if:
- `src/frontend/**` imports `@/backend/**`, `pg`, `livekit-server-sdk`, server `better-auth`, or `node:*`.
- `src/shared/**` imports `@/backend/**`, `@/frontend/**`, `pg`, `react`, or `node:*`.
- `src/app/api/**` imports `pg` or `@/backend/db/**` directly.
