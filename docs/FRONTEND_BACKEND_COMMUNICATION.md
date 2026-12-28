# Frontend–Backend Communication

CoSpace follows a strict **HTTP/JSON API boundary** between interactive client components and server-side backend modules.

## Request–Response Lifecycle

1. **User Action:** A user creates a room, edits the board, sends a message, or joins a meeting in a client component.
2. **Frontend Service Call:** The component calls a helper in `src/frontend/services/*.ts` (never raw `fetch()` inside UI components).
3. **HTTP Request:** The browser sends a same-origin HTTP request (`/api/...`) carrying the Better Auth session cookie and JSON payload (or file bytes for uploads).
4. **API Route Handler (`src/app/api/*/route.ts`):**
   - Rejects untrusted cross-origin requests via `rejectUntrustedOrigin`.
   - Verifies session via `auth.api.getSession`.
   - Applies rate limiting (`rateLimit`) where appropriate.
   - Reads and bounds the JSON body (`readJsonBody`).
   - Validates input with Zod schemas from `src/shared/validation/`.
   - Checks workspace membership and role authorization.
5. **Backend Service / Repository:** Executes business logic and parameterized SQL queries via `src/backend/db/pool.ts`.
6. **JSON Response:** Returns structured JSON with explicit HTTP status codes (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `410`, `413`, `429`, `500`) and `Cache-Control: no-store` on sensitive endpoints.
7. **UI Update:** The component updates React state or calls `router.refresh()`.

## Frontend Service Modules

| Module | Endpoints |
|---|---|
| `src/frontend/services/http.ts` | Shared `apiRequest()` and `jsonRequest()` helpers |
| `src/frontend/services/rooms.ts` | `/api/rooms`, `/api/rooms/[roomId]`, `/archive`, `/access`, `/join-requests`, `/join-requests/me`, `/members/[userId]` |
| `src/frontend/services/invitations.ts` | `/api/rooms/[roomId]/invitations`, `/invitations/[invitationId]`, `/api/invitations/accept` |
| `src/frontend/services/board.ts` | `/api/rooms/[roomId]/board` (`GET`, `PUT`, `PATCH`), `/images`, `/deleted` |
| `src/frontend/services/chat.ts` | `/api/rooms/[roomId]/chat` (`GET`, `POST`, `PATCH`), `/chat/file` |
| `src/frontend/services/meeting.ts` | `/api/rooms/[roomId]/presence`, `/meeting`, `/meeting-token` |

## Same-Origin vs. CORS

Unlike a split Vercel + separate VPS Express deployment, CoSpace serves its UI and `/api/*` routes from the **same origin** (`BETTER_AUTH_URL`). Because requests are same-origin:

- No wildcard `Access-Control-Allow-Origin` headers are needed or enabled.
- `rejectUntrustedOrigin` explicitly rejects browser requests whose `Origin` header differs from `getAppOrigin()` with HTTP `403`.
- Relative `/api/...` URLs avoid hardcoded hosts and remove the need for `NEXT_PUBLIC_API_BASE_URL`.
- If the backend is ever split onto another domain, configure strict per-origin CORS headers (`Access-Control-Allow-Origin: https://app.example.com`) and introduce `NEXT_PUBLIC_API_BASE_URL` strictly for the non-secret public host URL.

## Failure Behaviour

If a backend API call fails or the database is temporarily unavailable, frontend components catch network and non-OK responses and display inline fallback errors without crashing the UI shell. Because Next.js hosts SSR and API routes in one process, a full server outage affects both dynamic page loads and API calls.
