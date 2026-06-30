# Reels Playlist

Organize your Instagram Reels and YouTube Shorts into playlists, auto-track
tagged videos, and let AI draft titles and descriptions for you.

- Product overview & feature list: [`CLAUDE.md`](./CLAUDE.md)
- Architecture & code layout: [`tech-doc.md`](./tech-doc.md)

Everything below uses free, open-source software by default — there is no
required paid service to get this running.

## 1. Prerequisites

- [Node.js 20+](https://nodejs.org/)
- [Docker](https://www.docker.com/) + Docker Compose (recommended — runs
  Postgres, Redis, MinIO, and Ollama for you)
- A [Google Cloud](https://console.cloud.google.com/) project (free) for
  "Login with Google" and YouTube Data API access
- A [Meta Developer](https://developers.facebook.com/) app (free) if you
  want Instagram tracking

None of these require a paid plan to develop or run this app.

## 2. Quick start (Docker — recommended)

```bash
git clone <this-repo-url>
cd reels-playlist
cp .env.example .env
```

Open `.env` and at minimum set:

```bash
BETTER_AUTH_SECRET=$(openssl rand -base64 32)   # paste the output in
TOKEN_ENCRYPTION_KEY=$(openssl rand -base64 32) # paste a different one in
```

Then bring up the whole stack:

```bash
docker compose up -d --build
docker compose exec app npx prisma migrate deploy
docker compose exec app npx tsx prisma/seed.ts   # optional demo data
```

The app is now running at **http://localhost:3000**.

To enable AI title/description generation, pull a model into the
self-hosted Ollama container once (a few GB download, only needed the
first time):

```bash
docker compose exec ollama ollama pull llama3.1
```

Without this step, AI generation silently falls back to a simple templated
title (see `tech-doc.md` §6) — nothing breaks, you just won't get
AI-quality drafts until a model is pulled.

To stop everything: `docker compose down` (add `-v` to also wipe local data
volumes).

## 3. Local development (without Docker for the app itself)

Useful if you want hot-reload on the Next.js app while still using Docker
for its dependencies:

```bash
# Start just the infra services
docker compose up -d postgres redis minio ollama minio-init
docker compose exec ollama ollama pull llama3.1

# Install JS deps and set up the database
npm install
cp .env.example .env   # edit as above (DATABASE_URL etc. already point at localhost)
npx prisma migrate deploy
npm run db:seed         # optional

# Run the app and the background worker in separate terminals
npm run dev              # Next.js dev server → http://localhost:3000
npm run worker:dev       # BullMQ worker (tag-scan + AI generation), auto-restarts
```

## 4. Connecting Google (login + YouTube tracking)

1. In [Google Cloud Console](https://console.cloud.google.com/), create a
   project (free) and enable the **YouTube Data API v3**.
2. Configure the OAuth consent screen (External, free, no billing needed
   for the scopes this app uses).
3. Create an **OAuth 2.0 Client ID** (Web application) with these
   authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google` (login)
   - `http://localhost:3000/api/social/callback/youtube` (content access)
   - plus your production domain equivalents once deployed
4. Put the Client ID/Secret in `.env` as `GOOGLE_CLIENT_ID` /
   `GOOGLE_CLIENT_SECRET`.

This single set of credentials powers both "Login with Google" and the
"Connect YouTube" flow in Settings → Connected accounts (see `tech-doc.md`
§4 for why these are two separate OAuth grants).

## 5. Connecting Instagram

1. The creator's Instagram account must be a **Professional
   (Business/Creator) account** linked to a Facebook Page (a Meta
   requirement, not a paid feature).
2. Create an app at [developers.facebook.com](https://developers.facebook.com/),
   add the **Instagram Graph API** product, and set a valid OAuth redirect
   URI matching `META_REDIRECT_URI` in `.env`
   (`http://localhost:3000/api/social/callback/instagram` locally).
3. Put the App ID/Secret in `.env` as `META_APP_ID` / `META_APP_SECRET`.
4. For real users beyond your own test accounts, Meta requires **App
   Review** for the `instagram_basic` permission — free, but allow a few
   days for approval before launching publicly.

## 6. Database changes

This project uses Prisma migrations:

```bash
npx prisma migrate dev --name <change-description>   # create + apply locally
npx prisma migrate deploy                              # apply in production
npx prisma studio                                       # browse data in a GUI
```

## 7. Making it accessible to real users (deployment)

The whole app is a standard Dockerized Next.js app + worker + Postgres +
Redis + object storage, so any of the following work. Pick based on how
hands-on you want to be:

### Option A — Single VPS, fully self-hosted (cheapest, most control)

1. Get any small VPS (e.g. a free-tier Oracle Cloud ARM instance, or a
   low-cost Hetzner/DigitalOcean droplet) with Docker installed.
2. Point a domain's DNS at the VPS's IP.
3. Copy this repo to the server, fill in `.env` with production values
   (real `BETTER_AUTH_SECRET`/`TOKEN_ENCRYPTION_KEY`, your domain in
   `APP_URL`/`BETTER_AUTH_URL`, real OAuth credentials with production
   redirect URIs).
4. Put a free TLS-terminating reverse proxy in front of the `app` service —
   [Caddy](https://caddyserver.com/) is the simplest (automatic free
   HTTPS via Let's Encrypt, ~5 lines of config) or use Nginx + certbot.
5. `docker compose up -d --build`, then run the migrate/seed commands from
   §2 against the production containers.
6. Set up periodic `pg_dump` backups of the `postgres` volume (cron job is
   sufficient at small scale).

This option has zero required recurring paid services beyond the VPS
itself (which can be free-tier for low traffic).

### Option B — Split managed free tiers (least ops work)

If you'd rather not manage servers:

- **Web app**: deploy the Next.js app to [Vercel](https://vercel.com/)'s
  free Hobby tier (note: Vercel's serverless functions can't run the
  long-lived BullMQ worker — see below).
- **Database**: a free-tier Postgres from [Neon](https://neon.tech/) or
  [Supabase](https://supabase.com/).
- **Redis**: a free-tier instance from [Upstash](https://upstash.com/).
- **Object storage**: [Cloudflare R2](https://www.cloudflare.com/products/r2/)
  (generous free tier, S3-compatible — works as-is with `src/lib/s3.ts`)
  or [Backblaze B2](https://www.backblaze.com/cloud-storage)'s free tier.
- **Worker + Ollama**: these need a long-running process, so run the
  `worker` (and optionally `ollama`) Docker targets on a small always-on
  VPS or a service like [Fly.io](https://fly.io/) (has a free allowance),
  pointed at the same managed Postgres/Redis from above. Alternatively set
  `AI_PROVIDER=openai-compatible` and point at a free-tier hosted model
  (e.g. Groq's free tier) to avoid running Ollama yourself.

### Production checklist either way

- [ ] Real, unique `BETTER_AUTH_SECRET` and `TOKEN_ENCRYPTION_KEY` (never
      reuse the local dev values)
- [ ] `APP_URL` / `BETTER_AUTH_URL` set to your real `https://` domain
- [ ] OAuth redirect URIs updated in Google Cloud Console and the Meta App
      to match your production domain
- [ ] `NODE_ENV=production`
- [ ] Database migrations applied (`npx prisma migrate deploy`)
- [ ] Postgres backups configured
- [ ] The `worker` process is actually running somewhere reachable to
      Redis/Postgres — auto-upload silently does nothing if it isn't

## 8. Useful scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Next.js app in development mode |
| `npm run build` / `npm start` | Production build / start |
| `npm run worker` / `npm run worker:dev` | Run the background worker (prod / watch mode) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check with no emit |
| `npm run prisma:studio` | Visual database browser |
| `npm run db:seed` | Seed demo data |
