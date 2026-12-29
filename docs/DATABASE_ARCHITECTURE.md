# Database Architecture

CoSpace uses **PostgreSQL** accessed through a single `pg.Pool` instance exported by `src/backend/db/pool.ts`. All SQL statements use parameterized placeholders (`$1`, `$2`, …).

## Connection Management & Security (Audit L9)

- `src/backend/db/pool.ts` builds pool options via `buildPoolConfig(env)` (defined in `pool-config.mjs`, which the CLI scripts share) and caches the pool on `globalThis` in non-production environments to avoid exhausting connections during hot reloads.
- **TLS with certificate verification:** In `NODE_ENV=production`, `ssl: { rejectUnauthorized: true }` is enabled by default (supporting an optional custom CA bundle via `DATABASE_CA_CERT`). Production rejects `DATABASE_SSL_MODE=disable` and weak `ssl`/`sslmode` values in `DATABASE_URL`, and URL TLS parameters cannot override certificate verification. `disable` works only outside production.
- **Pool limits & timeouts:**
  - `max`: **20** in production / **10** in dev & test (`DATABASE_POOL_MAX`).
  - `connectionTimeoutMillis`: **10 000 ms** (`DATABASE_CONNECT_TIMEOUT_MS`).
  - `idleTimeoutMillis`: **30 000 ms** (`DATABASE_IDLE_TIMEOUT_MS`).
  - `statement_timeout`: **30 000 ms** (`DATABASE_STATEMENT_TIMEOUT_MS`).
- `tests/setup.ts` deletes `DATABASE_URL` and substitutes `DATABASE_URL_TEST` before any test imports the pool, refusing to run unless the test database name ends in `_test`.

### OAuth Token Encryption at Rest

Better Auth **1.7.30** natively supports encrypting OAuth tokens (`accessToken`, `refreshToken`, `idToken`) via `account.encryptOAuthTokens: true` in `src/backend/auth/auth.ts`:

- Tokens are encrypted with **XChaCha20-Poly1305** keyed by `BETTER_AUTH_SECRET`.
- Existing plaintext rows remain readable (`decryptOAuthToken()` skips values that do not match encrypted format) and are re-encrypted automatically on each user's next Google OAuth sign-in (`updateAccountOnSignIn` defaults to `true`).
- Rotating `BETTER_AUTH_SECRET` invalidates existing encrypted tokens; coordinate secret rotation with users re-authenticating via Google OAuth (or implement multi-secret rotation if supported by your deployment).

### Least-Privilege Database Roles (Production Setup)

Use two distinct PostgreSQL roles — **never** run the application as a superuser or table owner:

1. **`cospace_migrator`** (CI/deploy job only): Owns the schema and runs `node scripts/migrate.mjs`. Has DDL privileges (`CREATE`, `ALTER`, `DROP` on schema `public`).
2. **`cospace_app`** (running Next.js server & retention job): DML-only role with no `CREATE`/`DROP`/`ALTER`/`TRUNCATE` privileges:

```sql
-- Example template (run as admin during provisioning; supply strong generated passwords).
CREATE ROLE cospace_migrator LOGIN PASSWORD '<strong-migrator-password>';
CREATE ROLE cospace_app LOGIN PASSWORD '<strong-app-password>';

GRANT USAGE, CREATE ON SCHEMA public TO cospace_migrator;
GRANT USAGE ON SCHEMA public TO cospace_app;

-- Grant DML only to the runtime app role (including future tables created by migrator).
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO cospace_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO cospace_app;
ALTER DEFAULT PRIVILEGES FOR ROLE cospace_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO cospace_app;
ALTER DEFAULT PRIVILEGES FOR ROLE cospace_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO cospace_app;
```

### Backup, Restore & Verification Procedure

> Note: Automated backups and off-host encryption must be configured on your hosting provider / PostgreSQL service. Do not treat a backup as valid until a restore test succeeds.

1. **Backup (daily, custom compressed format, stored encrypted off-host):**
   ```bash
   pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL_ADMIN" > "cospace-$(date -u +%Y%m%dT%H%M%SZ).dump"
   ```
   Encrypt the dump at rest (e.g., KMS/SSE on S3/R2 or `age`/`gpg`) and configure automated retention (e.g., 30 days daily + 12 monthly).
2. **Restore into an isolated verification database:**
   ```bash
   createdb cospace_restore_check
   pg_restore --no-owner --no-acl --exit-on-error --dbname=cospace_restore_check cospace-YYYYMMDDTHHMMSSZ.dump
   ```
3. **Verify integrity (monthly drill):**
   - Confirm `schema_migrations` matches expected latest migration.
   - Check row counts on `user`, `workspace`, `workspace_member`, `board`, `chat_message`, `invitation`.
   - Drop `cospace_restore_check` after recording verification date and result.

### Credential Rotation Procedure

1. Create a new database password/role (e.g., `cospace_app_v2`) with identical least-privilege grants.
2. Update `DATABASE_URL` in your secret manager and perform a rolling restart of all app instances.
3. Verify zero connections remain on the old role in `pg_stat_activity`.
4. Revoke login / drop the retired role password.

## Database Scripts

Run locally with `node --env-file=.env.local scripts/<name>.mjs`. All scripts connect through `scripts/lib/db.mjs`:

- A database that is not on this machine (not `localhost`/`127.0.0.1`/a local socket) gets the production TLS rules, even without `NODE_ENV=production`. Set `NODE_ENV=production` to force them for a tunnel on `localhost`.
- Migrations and cleanup have no statement timeout; the other scripts use the pool's.
- Errors show the code and message only, not row values.

**Output is free of names and email addresses.** `list-users.mjs` shows user IDs, verification status and creation time; `list-workspaces.mjs` shows workspace IDs, visibility, status and member counts. IDs still identify records, so do not post the output publicly.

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
| `019_workspace_view_only.sql` | Persists per-member view-only restrictions across leave, removal, and block/unblock rejoin |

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
- **Workspace Deletion (`src/backend/services/workspaces.ts`):** Verifies ownership and exact confirmation name on the server, locks the workspace row, captures member IDs, deletes workspace rows (cascading dependent records), commits first, then removes uploaded files and disconnects LiveKit participants.
- **Board Updates (`src/backend/services/board.ts`):** Uses optimistic version checks returning HTTP `409` on concurrent saves; clients pull, merge, and retry. Charts are stored directly inside `board.elements` JSONB with strict Zod validation (no extra tables).

## Local Storage Note

Uploaded board images and chat attachments are currently saved on local disk under `uploads/<roomId>/` via `src/backend/services/storage.ts`, with strict regex validation (`IMAGE_ID` and 12-char hex `roomId`) to block path traversal. To move to cloud object storage (e.g. S3/R2), replace `src/backend/services/storage.ts`.
