# Database Architecture

CoSpace uses **PostgreSQL** accessed through a single `pg.Pool` instance exported by `src/backend/db/pool.ts`. All SQL statements use parameterized placeholders (`$1`, `$2`, …).

## Connection Management

- `src/backend/db/pool.ts` caches the pool on `globalThis` in development to avoid exhausting connections during hot reloads.
- The connection string is read dynamically from `getDatabaseUrl()` (`src/backend/config/env.ts`).
- `tests/setup.ts` deletes `DATABASE_URL` and substitutes `DATABASE_URL_TEST` before any test imports the pool, refusing to run unless the test database name ends in `_test`.

## Schema & Migrations

Migrations live in `migrations/` and are applied sequentially by `node scripts/migrate.mjs` (tracked in `schema_migrations`):

| Range | Purpose |
|---|---|
| `001_baseline.sql` | Better Auth tables (`user`, `session`, `account`, `verification`), `workspace`, `workspace_member` |
| `002_workspace_member_user_index.sql` | Lookup index for user workspace listings |
| `003_invitation.sql` | Hashed invitation tokens, expiration, and max-use tracking |
| `004_workspace_archive.sql` | Soft-archive state (`archived_at`) on `workspace` |
| `005_board.sql` | `board` table with `elements` `jsonb` and optimistic concurrency `version` |
| `006_member_last_seen.sql` | Presence timestamps on `workspace_member` |
| `007_member_reaction.sql` | Short-lived emoji reactions |
| `008_rate_limit.sql` | Shared database-backed rate-limit buckets |
| `009_board_background.sql` | Shared board background preference |
| `010_member_access.sql` | Per-member view-only and workspace block rules |
| `011_board_editors.sql` | Per-element last-editor attribution |
| `012_join_request.sql` | Pending room join requests |
| `013_meeting.sql` – `014_meeting_reply.sql` | Meeting policy, attendance, and declined-meeting state |
| `015_board_deletion.sql` | Deleted board element history |
| `016_chat.sql` – `017_chat_files.sql` | Team/private chat messages, read markers, and file attachments |
| `018_board_image_and_retention.sql` | `board_image` size tracking for cumulative image quotas + indexes for retention pruning and chat attachment quota sums |

Already-applied migrations are immutable; new schema changes must be added as a new numbered `.sql` file.

## Quotas & Data Retention

- **Chat attachment quota:** Default **50 MiB** per workspace (`MAX_WORKSPACE_CHAT_FILE_BYTES`), enforced transactionally inside `sendMessage()` (`src/backend/services/chat.ts`) by locking the parent `workspace` row `FOR UPDATE`.
- **Whiteboard image quota:** Default **100 MiB** per workspace (`MAX_WORKSPACE_IMAGE_BYTES`), tracked in `board_image` and enforced transactionally inside `saveBoardImage()` (`src/backend/services/storage.ts`) with filesystem rollback on DB failure.
- **Board deletion retention:** Recovery rows in `board_deletion` are retained for **90 days** (`BOARD_DELETION_RETENTION_DAYS`). Older rows are pruned out-of-band (never on board saves) by `scripts/cleanup-retention.mjs` / `src/backend/services/retention.ts`.
- **Orphan image cleanup:** Tracked `board_image` entries older than **24 hours** (`ORPHAN_IMAGE_GRACE_HOURS`) that are referenced by **neither** `board.elements` **nor** any surviving `board_deletion` row are safely deleted inside a workspace-locked transaction, then removed from disk.

### Running Scheduled Cleanup

- **Dry run:** `node --env-file=.env.local scripts/cleanup-retention.mjs --dry-run`
- **Production (daily cron / scheduled job):** `node scripts/cleanup-retention.mjs`
- **Test DB:** `node --env-file=.env.local scripts/cleanup-retention.mjs --test`

## Data Integrity & Transactions

- **Room Creation (`src/backend/repositories/rooms.ts`):** Inserts `workspace` and owner `workspace_member` row atomically inside `BEGIN … COMMIT` with rollback on error.
- **Workspace Deletion (`src/backend/services/workspaces.ts`):** Verifies ownership and exact confirmation name on the server, ends active LiveKit participants, deletes workspace rows (cascading dependent records across all 9 referencing tables), and removes uploaded files safely.
- **Board Updates (`src/backend/services/board.ts`):** Uses optimistic version checks returning HTTP `409` on concurrent saves; clients pull, merge, and retry. Charts are stored directly inside `board.elements` JSONB with strict Zod validation (no extra tables).

## Local Storage Note

Uploaded board images and chat attachments are currently saved on local disk under `uploads/<roomId>/` via `src/backend/services/storage.ts`, with strict regex validation (`IMAGE_ID` and 12-char hex `roomId`) to block path traversal. To move to cloud object storage (e.g. S3/R2), replace `src/backend/services/storage.ts`.
