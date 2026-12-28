# Architecture

CoSpace uses a **modular single-host Next.js App Router architecture** inside a single repository and a single `package.json`. It enforces strict frontend, shared, and backend boundaries without duplicating dependencies or running a separate Express server.

## Layer Map

```mermaid
flowchart LR
  User["Browser User"] --> UI["src/app + src/frontend/components"]
  UI --> Svc["src/frontend/services (fetch)"]
  Svc -->|"HTTPS / JSON"| API["src/app/api/*/route.ts"]
  API --> Sec["src/backend/security + auth"]
  API --> SvcB["src/backend/services & repositories"]
  SvcB --> DB[("PostgreSQL (src/backend/db/pool.ts)")]
  UI -.-> Shared["src/shared (validation, domain types)"]
  API -.-> Shared
  SvcB -.-> Shared
```

## Directory Responsibilities

| Directory | Environment | Responsibility |
|---|---|---|
| `src/app/` | Server & Client | Next.js file-based routes, layouts, Server Components, and thin `api/*/route.ts` HTTP handlers. |
| `src/frontend/components/` | Browser / SSR | Reusable UI components (navigation, workspace cards, dialogs, ambient backgrounds). |
| `src/frontend/services/` | Browser | Typed same-origin `fetch()` wrappers for every backend API endpoint. |
| `src/frontend/auth/` | Browser | Better Auth React client (`authClient`). |
| `src/frontend/lib/` | Browser / Pure | Client-safe domain helpers (board geometry, groups, guides, merge, shapes, templates, charts, time formatting). |
| `src/shared/validation/` | Both | Zod schemas shared between client and server (`board.ts`, `rooms.ts`). |
| `src/shared/domain/` | Both | Isomorphic types and helpers (`board-types.ts`, `board-layers.ts`, `image-type.ts`, `messaging-overview.ts`, `reactions.ts`). |
| `src/shared/security/` | Both | Pure safe-redirect validation (`redirect.ts`). |
| `src/backend/config/` | Server-only | Dynamic runtime environment getters (`env.ts`). |
| `src/backend/db/` | Server-only | PostgreSQL connection pool singleton (`pool.ts`). |
| `src/backend/auth/` | Server-only | Better Auth server configuration (`auth.ts`). |
| `src/backend/security/` | Server-only | Database-backed rate limiting, origin check, bounded JSON reader, invitation token hashing. |
| `src/backend/repositories/` | Server-only | Focused SQL data access extracted from API routes (`rooms.ts`, `board-deletions.ts`, `presence.ts`). |
| `src/backend/services/` | Server-only | Core business logic and DB operations (`access`, `board`, `board-editors`, `chat`, `chat-access`, `chat-overview`, `invitations`, `meeting`, `meeting-state`, `storage`, `workspaces`). |
| `migrations/` | CLI | Ordered, immutable SQL schema migrations (`001`–`017`). |
| `scripts/` | CLI | Migration runner and read-only DB inspection utilities. |
| `tests/` | Test runner | Integration tests running against an isolated `*_test` PostgreSQL database. |

## Import Boundary Enforcement

Boundaries are enforced automatically by **ESLint (`no-restricted-imports`)** in `eslint.config.mjs`:

- `src/frontend/**` cannot import `@/backend/**`, `pg`, `livekit-server-sdk`, `better-auth` (server entry), or `node:*`.
- `src/shared/**` cannot import `@/backend/**`, `@/frontend/**`, `pg`, `react`, or `node:*`.
- `src/app/api/**` cannot import `pg` or `@/backend/db/**` directly — queries go through `src/backend/repositories/` or `src/backend/services/`.

## Git Branching Model

Keep `main` stable. Perform isolated feature or refactor work on dedicated branches (for example `chore/architecture-restructure` or `feature/<name>`), verify with TypeScript, ESLint, tests, and `next build`, and merge only after review.
