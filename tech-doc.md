# Technical Documentation

Engineering reference for Reels Playlist. For product behavior see
`CLAUDE.md`; for running/deploying see `README.md`.

## 1. Stack

| Concern            | Choice                              | Why |
|---------------------|--------------------------------------|-----|
| Framework           | Next.js 14 (App Router, TypeScript)  | SSR + API routes in one deployable, large ecosystem |
| Database             | PostgreSQL                           | Relational data (users, playlists, videos) with real FKs |
| ORM                  | Prisma                               | Type-safe schema/migrations, good DX |
| Auth                 | Better Auth                          | Open source, self-hosted, no per-MAU cost (vs. Clerk) |
| Cache / job broker    | Redis (ioredis)                      | BullMQ backing store + OAuth state cache |
| Background jobs      | BullMQ                               | Reliable retryable jobs for scanning/AI generation |
| Object storage        | S3-compatible (MinIO by default)     | Free self-hosted default; swap for AWS S3/R2/B2 via env vars only |
| AI generation         | Self-hosted Ollama (default)         | Free, no per-token cost; swappable to any OpenAI-compatible endpoint |
| UI                    | Tailwind CSS + Radix UI primitives   | Accessible, unstyled primitives + utility CSS for a custom design system |
| Drag-and-drop         | @dnd-kit                             | Manual playlist video ordering |
| Data fetching (client)| SWR                                   | Lightweight cache/revalidation for client components |
| Containerization       | Docker + docker-compose              | One command to bring up the full stack locally |

Nothing in this list requires a paid account to run. Swapping any single
piece for a managed/paid equivalent is purely a deployment decision (see
README "Scaling beyond the free tier").

## 2. Repository layout

```
prisma/
  schema.prisma         Database schema (see §3)
  seed.ts                Demo data seeder
src/
  app/
    page.tsx              Public landing page
    (auth)/login, /signup  Auth pages (Better Auth client calls)
    (dashboard)/           Authenticated app shell (layout.tsx redirects
                            to /login when there is no session)
      dashboard/            Overview/stats page
      playlists/            Playlist list + [id] detail page
      settings/             Profile + connected accounts pages
    api/
      auth/[...all]/        Better Auth's catch-all route handler
      playlists/             CRUD + reorder + autoupload toggle
      videos/[id]/            Edit/delete a single video
      social/connect|callback/[platform]/   OAuth connect flow for
                                              Instagram/YouTube *content*
                                              access (separate from login)
      social/connections/     List/disconnect linked accounts
      ai/generate/             On-demand AI title/description draft
  components/
    ui/                     Hand-rolled shadcn-style primitives (Button,
                             Dialog, Select, Switch, etc.) built on Radix
    playlist/                Playlist/video-specific components
    settings/, nav/, auth/, landing/
  lib/
    auth.ts, auth-client.ts  Better Auth server/client config
    get-session.ts           Server Component/Route Handler session helper
    prisma.ts                Prisma client singleton
    redis.ts                ioredis singleton
    s3.ts                    S3/MinIO client + upload helpers
    ai.ts                    AI provider abstraction (Ollama / OpenAI-compatible)
    queue.ts                 BullMQ queue definitions + enqueue helpers
    crypto.ts                AES-256-GCM encrypt/decrypt for OAuth tokens
    validation.ts             Zod schemas shared by API routes and forms
    social/                  Per-platform OAuth + fetch-by-tag implementations
  workers/
    index.ts                 Worker process entry point (run via `npm run worker`)
    tag-scan.worker.ts        Finds new tagged videos, inserts them, enqueues AI job
    ai-metadata.worker.ts     Drafts title/description for one video
    scheduler.ts              Periodically enqueues tag-scan for due playlists
  types/index.ts              Client-facing DTO types (serialized API shapes)
Dockerfile                    Multi-stage build: `web` and `worker` targets
docker-compose.yml             postgres, redis, minio, ollama, app, worker
```

## 3. Data model

See `prisma/schema.prisma` for the source of truth. Summary:

- **User / Session / Account / Verification** — owned by Better Auth; do not
  hand-edit these shapes without checking Better Auth's expected schema.
- **SocialConnection** — one row per linked Instagram/YouTube account.
  Distinct from `Account` (which is for *login* OAuth). Holds encrypted
  `accessToken`/`refreshToken`, `tokenExpiresAt`, and `status`. Unique on
  `(userId, platform, externalAccountId)` so the same channel/IG account
  can't be linked twice.
- **Playlist** — `(userId, trackingTag)` is unique so a tag can't be reused
  across a user's own playlists. `sortMode` is `DATE_DESC | DATE_ASC |
  MANUAL`. `autoUploadEnabled` can only be true if `trackingTag` is set
  (enforced in the API layer, not a DB constraint).
- **Video** — belongs to one playlist. `position` is only meaningful when
  the playlist is in `MANUAL` sort mode. `source` is `MANUAL` or `AUTO`.
  `externalId` (platform-native video ID) + `playlistId` are unique
  together, which is how the tag-scan worker de-duplicates.
- **TagScanJob** — append-only audit log of each auto-upload scan
  (`PENDING|RUNNING|SUCCESS|FAILED`, `videosFound`, `error`). Useful for
  debugging why a playlist isn't picking up new videos.

ER sketch:

```
User 1──* SocialConnection
User 1──* Playlist 1──* Video
Playlist 1──* TagScanJob
```

## 4. Auth model — two distinct OAuth flows

This is the one thing most likely to confuse a new contributor:

1. **Login OAuth** (`/api/auth/[...all]`, driven by Better Auth) — proves
   who the user is. Google login scope is just profile/email.
2. **Content OAuth** (`/api/social/connect/[platform]` →
   `/api/social/callback/[platform]`) — grants the app permission to *read*
   a creator's Instagram/YouTube videos. Implemented by hand (not Better
   Auth) because it needs platform-specific scopes
   (`youtube.readonly`, `instagram_basic`, etc.) and writes into
   `SocialConnection`, not Better Auth's `Account` table.

The content OAuth flow uses a short-lived `state` token stored in Redis
(`oauth:state:<token>` → `userId`, 10 min TTL) to bind the callback back to
the user who initiated it, since the callback request has no other reliable
way to know which user is connecting (it's a redirect from a third party).

## 5. Background job architecture

Two BullMQ queues (`src/lib/queue.ts`), processed by a separate Node
process (`src/workers/index.ts`, run via `npm run worker` or the `worker`
service in `docker-compose.yml` — never in the Next.js web process, so a
slow social-API or AI call never blocks an HTTP request):

- **`tag-scan`** — input `{ playlistId }`. Loads the playlist owner's
  *active* `SocialConnection`s, calls each provider's `fetchVideosByTag`,
  inserts any video not already present (by `externalId`), then enqueues an
  `ai-metadata` job per newly inserted video. Job ID is pinned to
  `scan-${playlistId}` so a playlist already queued/running is never
  duplicated.
- **`ai-metadata`** — input `{ videoId }`. Loads the video's playlist and
  sibling videos, calls `generateVideoMetadata`, writes the result back
  onto the video row (`title`, `description`, `aiGenerated: true`).

`scheduler.ts` runs a `setInterval` (default every `TAG_SCAN_INTERVAL_MINUTES`)
that finds every playlist with `autoUploadEnabled: true` and enqueues a
`tag-scan` job for each. Toggling auto-upload on via the API
(`PATCH /api/playlists/[id]/autoupload`) also enqueues an immediate
out-of-band scan so the user doesn't wait for the next tick.

## 6. AI generation contract

`src/lib/ai.ts` exports `generateVideoMetadata(input): Promise<{ title,
description }>`. It always returns a value — on any failure (timeout, bad
JSON from the model, network error) it falls back to a deterministic
`"{playlistName} #{n}"` title rather than throwing, so a flaky AI backend
never blocks adding/discovering a video.

Provider selection is via `AI_PROVIDER`:
- `ollama` (default) — POSTs to `${OLLAMA_BASE_URL}/api/chat` with
  `format: "json"`.
- `openai-compatible` — POSTs to `${AI_API_BASE_URL}/chat/completions`
  with `response_format: { type: "json_object" }`; works with any
  OpenAI-compatible host (Groq, OpenRouter, vLLM, LM Studio, etc.).

## 7. Social provider abstraction

`src/lib/social/types.ts` defines `SocialProvider`:

```ts
interface SocialProvider {
  platform: SocialPlatform;
  buildAuthUrl(state): string;
  exchangeCode(code): Promise<OAuthTokens>;
  refreshAccessToken(refreshToken): Promise<OAuthTokens>;
  fetchProfile(accessToken): Promise<ConnectedAccountProfile>;
  fetchVideosByTag(accessToken, externalAccountId, tag): Promise<FetchedVideo[]>;
}
```

`youtube.ts` and `instagram.ts` implement this against the real YouTube
Data API v3 and Meta Graph API respectively. Adding a new platform means
implementing this interface and registering it in `src/lib/social/index.ts`
— no changes needed to the worker, API routes, or UI.

**Operational notes:**
- *YouTube*: reuses `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, but requests
  the additional `youtube.readonly` scope on top of login scopes (separate
  consent screen via the content-OAuth flow in §4). Free quota is 10,000
  units/day by default; `search.list` costs 100 units/call, so tag scans
  are intentionally infrequent (default every 30 min) rather than real-time.
- *Instagram*: requires the creator's account to be a **Professional
  (Business/Creator) account connected to a Facebook Page** — a Meta
  platform requirement, not a paid feature. Requires a Meta Developer App;
  in production, Meta app review is needed for `instagram_basic` beyond a
  small number of test users. Long-lived tokens last ~60 days and are
  re-extended on each successful scan (no refresh-token grant exists for
  Meta — `refreshAccessToken` re-exchanges the current token instead).

## 8. API surface

All routes under `src/app/api/**` except `auth/[...all]` and the OAuth
connect/callback redirects return JSON and require a Better Auth session
(checked via `getServerSession()`); unauthenticated requests get `401`.
Ownership is checked on every mutating route (a user can only read/edit
their own playlists/videos/connections) — see `loadOwnedPlaylist` /
`loadOwnedVideo` helper patterns in the route files.

Key routes:
- `GET/POST /api/playlists` — list/create
- `GET/PATCH/DELETE /api/playlists/[id]` — read/update/delete (PATCH
  handles name, description, trackingTag, sortMode)
- `PATCH /api/playlists/[id]/autoupload` — `{ enabled }`, requires a
  trackingTag to enable
- `POST /api/playlists/[id]/videos` — add a video manually
- `PATCH /api/playlists/[id]/videos/reorder` — `{ order: string[] }`,
  bulk-updates `position` and flips `sortMode` to `MANUAL`
- `PATCH/DELETE /api/videos/[id]` — edit/delete one video
- `POST /api/ai/generate` — `{ playlistId, url, platform }` → drafts
  `{ title, description }` without persisting anything
- `GET /api/social/connections`, `DELETE /api/social/connections/[id]`
- `GET /api/social/connect/[platform]` → redirects to the provider's OAuth
  consent screen
- `GET /api/social/callback/[platform]` → exchanges code, upserts
  `SocialConnection`, redirects to `/settings/accounts`

## 9. Frontend notes

- Client components fetch through `src/lib/api-client.ts`'s `apiFetch`/
  `fetcher`, paired with SWR for caching/revalidation; optimistic local
  updates are used for reorder/toggle actions with rollback (`mutate()`
  with no args) on failure.
- `src/components/ui/*` is a small hand-built component set in the
  shadcn/ui style (Radix primitives + `class-variance-authority` +
  Tailwind) — extend it the same way rather than introducing a second
  component library.
- Drag-and-drop reordering (`components/playlist/video-list.tsx`) only
  activates when the playlist's `sortMode === "MANUAL"`; otherwise videos
  render in plain (non-sortable) date order.

## 10. Environment variables

See `.env.example` for the full list with inline comments. Required for a
minimal working instance: `DATABASE_URL`, `BETTER_AUTH_SECRET`,
`REDIS_URL`. Everything else has a sane local-dev default (MinIO/Ollama
endpoints) or only needs setting if the corresponding feature
(social login/connect, AI generation) is exercised.

## 11. Known limitations / good next steps

- No automated test suite yet (unit/integration). Prioritize adding tests
  around `lib/validation.ts`, the tag-scan worker's dedup logic, and the AI
  fallback path before this grows much further.
- Tag matching is a simple substring check (`caption.includes("#tag")`);
  no fuzzy matching or hashtag normalization (e.g. casing, Unicode) beyond
  lowercasing.
- No rate limiting on API routes yet — add before opening this up beyond
  trusted users (the YouTube/Instagram quota limits are the more pressing
  constraint today).
- No real-time updates (e.g. websockets) when the background worker adds a
  video — the UI picks it up on next SWR revalidation/page load.
- `instagram.ts`/`youtube.ts` are written against the real APIs but are
  untested against live credentials in this environment — exercise them
  against a real Meta App / Google Cloud project before relying on them in
  production, and watch for Graph API version drift (`GRAPH_VERSION`
  constant in `instagram.ts`).
