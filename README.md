# CoSpace — Ideas Meet Here.

CoSpace is a real-time collaborative workspace and whiteboard platform built with **Next.js App Router**, **TypeScript**, **Tailwind CSS v4**, **PostgreSQL**, **Better Auth**, and **LiveKit**.

## Key Features

- **Authentication:** Email/password and Google OAuth powered by Better Auth with database-backed rate limiting.
- **Workspaces & Rooms:** Public and private rooms, workspace dashboard, archives, member permissions, owner-controlled invitations, join requests, and transactional deletion.
- **Collaborative Whiteboard:** Freehand drawing, shapes, text, sticky notes, images, undo/redo, deleted-item history, 73 templates, and 6 interactive SVG chart types (`pie`, `doughnut`, `bar`, `horizontalBar`, `line`, `area`).
- **Meetings:** Floating draggable/resizable LiveKit video tiles with attendance and screen-share permission sync.
- **Messaging:** Workspace-grouped team chat, shared-workspace private DMs, emoji picker, and file sharing.

## Project Structure

```text
cospace/
├── migrations/                  # Immutable SQL migrations (001..017)
├── scripts/                     # Migration & diagnostic CLI scripts
├── public/                      # Static assets & reaction images
├── uploads/                     # Local disk storage for board/chat files (dev)
├── tests/                       # 26 PostgreSQL integration test suites
├── docs/                        # Architecture, API flow, DB, and security docs
└── src/
    ├── app/                     # Next.js App Router pages, layouts & thin API routes
    ├── frontend/                # Browser-safe UI layer (components, auth client, API services, libs)
    ├── shared/                  # Isomorphic Zod validation, domain types & redirect helpers
    └── backend/                 # Server-only config, db pool, auth, security, repositories, services
```

## Quick Start

1. Copy `.env.example` to `.env.local` and fill in your PostgreSQL, Better Auth, Google OAuth, and LiveKit credentials.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Apply database migrations:
   ```bash
   node scripts/migrate.mjs
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

## Common Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js development server on `http://localhost:3000` |
| `npx tsc --noEmit` | Run strict TypeScript checks |
| `npm run lint` | Run ESLint (including frontend/shared/backend boundary rules) |
| `npm test` | Run unit + integration tests via Vitest (requires `DATABASE_URL_TEST`) |
| `npm run build` | Build production bundle |

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Modular layer layout and responsibilities.
- [docs/FRONTEND_BACKEND_COMMUNICATION.md](docs/FRONTEND_BACKEND_COMMUNICATION.md) — Request-response lifecycle, API routes, and same-origin vs. CORS.
- [docs/DATABASE_ARCHITECTURE.md](docs/DATABASE_ARCHITECTURE.md) — PostgreSQL schema overview, migrations, and transactional rules.
- [docs/SECURITY.md](docs/SECURITY.md) — Auth, authorization, ESLint boundaries, CSP, origin checks, and secrets.
