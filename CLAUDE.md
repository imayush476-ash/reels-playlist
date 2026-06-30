# Reels Playlist

This file is for Claude (and any future engineer) working in this repo. It
describes the product, the feature set, and the intent behind key decisions
so future changes stay consistent with the original design. For *how the
code is built* (stack, schema, file layout, request flows), see
`tech-doc.md`. For *how to run/deploy it*, see `README.md`.

## What this product is

Reels Playlist is a SaaS app for short-form video creators. It lets a
creator collect their Instagram Reels and YouTube Shorts into named
playlists, and optionally automates that collection: tag your videos with a
unique hashtag, and the app watches your connected accounts and adds new
matching uploads to the right playlist automatically — with an AI-drafted
title and description that matches the style of the rest of the playlist.

Think of it as "Spotify playlists, but for a creator's own Reels/Shorts,"
with a tag-based auto-import pipeline on top.

## Target user

A solo creator or small team posting Reels/Shorts regularly who wants to:
- Group related videos (e.g. "Recipes", "Travel Vlogs", "Day 1–100 of X")
  without manually re-organizing them in Instagram/YouTube's native UI.
- Stop hand-writing similar titles/descriptions for every video in a series.
- Not have to remember to add every new video to the right collection.

## Core features

### 1. Authentication
- Sign up / log in with **Google OAuth** or **email + password**.
- Powered by Better Auth (open source, self-hosted, no per-user billing —
  deliberately chosen over Clerk to avoid a future paid dependency).

### 2. Connected accounts
- A user links their **Instagram** (Professional/Business account via Meta
  Graph API) and/or **YouTube** (via YouTube Data API v3) account(s) from
  Settings → Connected accounts.
- This is a *separate* OAuth grant from login — login proves who the user
  is; a connected account grants read access to that platform's videos for
  tag scanning. A user can connect accounts without ever using Google login.
- Tokens are encrypted at rest (see `src/lib/crypto.ts`) before being stored
  in the `SocialConnection` table.

### 3. Playlists
- A playlist has: **name** (required), **description** (optional), and an
  optional **tracking tag** (a hashtag/keyword the creator stamps in their
  captions, e.g. `#quickrecipes`).
- A tracking tag is unique per user — you can't reuse the same tag across
  two playlists you own.
- Sorting: a playlist is sorted either by **upload date** (newest-first or
  oldest-first) or **manually** (drag-and-drop). Switching sort modes is
  per-playlist and persisted on the `Playlist.sortMode` field.

### 4. Videos
- Each video has: **title** (required), **description** (optional), a
  **platform** (`YOUTUBE` or `INSTAGRAM`), and a **link** to the original
  Reel/Short (required — every video must have at least one platform URL).
- Videos can be added two ways:
  - **Manually**: paste a link, write (or AI-generate) a title/description.
  - **Automatically**: the tag-scan worker discovers it via the playlist's
    tracking tag (see below). Auto-added videos are flagged
    `source: AUTO` and get an AI-drafted title/description before the
    creator ever sees them.
- Manual reordering (drag-and-drop) only applies/persists when the
  playlist's sort mode is `MANUAL`; dragging a video also flips the
  playlist into manual mode (mirrors how Spotify/YouTube playlist
  reordering works — dragging *is* the act of choosing manual order).

### 5. Tag-based auto-upload
- If a playlist has a tracking tag, an **"Auto-upload" toggle** appears.
  Turning it on tells the background worker to periodically scan every
  connected Instagram/YouTube account for new videos whose caption/title
  contains that tag, and add any not already in the playlist.
- This is a polling design (not real-time webhooks), because neither
  platform offers a free real-time "new video" webhook suitable for this
  use case. Poll interval is configurable via `TAG_SCAN_INTERVAL_MINUTES`.
- Turning the toggle on immediately enqueues an out-of-band scan so the
  creator doesn't have to wait for the next scheduled tick.
- Removing a playlist's tracking tag automatically turns auto-upload off
  (a playlist can't auto-track without a tag to match against).

### 6. AI title/description generation
- Two entry points, same underlying model in `src/lib/ai.ts`:
  1. **Manual "Generate with AI" button** in the Add Video dialog — drafts a
     title/description for a link the user is about to add, which they can
     edit before saving.
  2. **Automatic**, for every video the tag-scan worker discovers — runs
     without user interaction so auto-tracked videos never sit with a raw
     caption as their title.
- The model is given the playlist's name/description plus up to the 10
  most recent existing video titles/descriptions in that playlist, and asked
  to match their tone, length, and any recurring naming pattern (e.g. "Day
  12: ...", "5-Minute X").
- Defaults to a **self-hosted Ollama** model (free, no per-token cost, no
  required external API key) so the app has no mandatory paid AI dependency.
  Can be pointed at any OpenAI-compatible endpoint instead (see
  `AI_PROVIDER` in `.env.example`) if the user wants a hosted model.
- If generation fails or times out, a deterministic fallback title is used
  instead of blocking the video from being added — the feature degrades
  gracefully rather than erroring out the whole flow.

## Deliberate non-goals (for now)

- **No actual video upload/posting to Instagram/YouTube.** The app only
  *organizes and links to* videos that already exist on those platforms —
  it never publishes content on a creator's behalf. ("Auto-upload" in the
  product means "auto-add to playlist," not "auto-post to social media.")
- **No team/multi-user playlists.** Each playlist belongs to exactly one
  user (`Playlist.userId`). Sharing/collaboration is a possible future
  feature, not in this MVP.
- **No paid infrastructure requirement.** Every default in this repo
  (Postgres, Redis, MinIO, Ollama, Better Auth) is free and self-hostable.
  Swapping any of them for a paid managed equivalent (RDS, Upstash, S3,
  a hosted LLM) is a deployment choice, never a code requirement.

## Design principles to keep in mind when extending this app

- **Auto-upload only ever adds, never deletes or reorders existing videos.**
  A creator's manual organization should never be silently undone by the
  background worker.
- **AI output is always editable before it's persisted** in the manual
  flow, and always overwritable after the fact in the auto flow (a video's
  title/description are normal editable fields regardless of how the video
  was added).
- **Every external integration is provider-abstracted**
  (`src/lib/social/types.ts`'s `SocialProvider` interface) so adding a third
  platform (e.g. TikTok) later means implementing one interface, not
  touching the worker, API routes, or UI.
- Keep the stack free/open-source by default; if a feature seems to need a
  paid API, look for a self-hostable or free-tier alternative first and
  document the tradeoff rather than hard-coding a paid dependency.
