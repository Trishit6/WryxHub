<div align="center">

# WryxHub

**One space for conversations, communities, live media, study, and creative tooling.**

A local-first React single-page application with optional Clerk authentication and a Supabase-backed live layer.

![React](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Vite](https://img.shields.io/badge/Vite-7-646cff)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Edge%20Functions-3ecf8e)
![Clerk](https://img.shields.io/badge/Auth-Clerk-6c47ff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06b6d4)

</div>

> **Project status:** active development. WryxHub runs without any backend credentials in local-first mode, with on-device accounts and browser-persisted workspace state. Live collaboration, realtime messaging, WebRTC sessions, Jamendo discovery, and file-backed Study content activate when Clerk and Supabase are configured. Several screens are still local-state or seed-data prototypes; see [Current Implementation Status](#current-implementation-status).

## Project Overview

WryxHub brings a workspace, community spaces, direct messaging, live calls and parties, WebRTC livestreaming, a music player with Jamendo discovery, a Study Zone, an in-browser WryxOS desktop, and a Rust/WASM design studio into one browser application.

The repository contains:

- **A Vite + React frontend** that works offline from external services using `localStorage`.
- **Optional Clerk authentication** for real user accounts and admin roles.
- **An optional Supabase backend** built from PostgreSQL migrations, Row Level Security, Realtime, Storage, and Deno Edge Functions.
- **Native browser WebRTC** for peer-to-peer calls and one-to-many livestreams.
- **Standalone tooling** including the WryxBridge Windows companion for WSL integration and Rust/WASM modules for WryxOS and WryxStudio.

The previous documentation described an Express/MySQL/Drizzle/Socket.IO stack and features such as a Hal AI companion and calendar that are not present in this codebase. This README reflects the executable source and configuration.

## Feature Overview

| Area | What is implemented | Runs on |
|---|---|---|
| Public site | Landing, manifesto, pricing/arsenal comparison, and contact/signal pages at `/`, `/manifesto`, `/arsenal`, `/signal` | Frontend only; contact form is client-side |
| Authentication | Clerk sign-in/sign-up when configured; otherwise local on-device accounts in browser storage | Clerk or local browser storage |
| Workspace shell | URL-driven screens, lazy-loaded views, per-account workspace persistence, error boundary | Frontend only |
| Friends & presence | User search, friend requests, suggestions, friends list, presence updates | Clerk + Supabase live backend |
| Inbox / DMs | Direct threads, replies, attachments, voice notes via `MediaRecorder`, edit/delete, read and mute controls, call launch | Clerk + Supabase live backend for sync; local state fallback |
| Zones & chat | Workspace zones with channels, messages, image attachments, replies, reactions, meeting cards | Local fallback; live sync through `chat.*` and `inbox.*` APIs |
| Crews & discovery | Public/private crews, roles, invitations, text channels, member presence; Discover showcase for crews and creators | Live crew flows require backend; Discover has seeded showcase data |
| Parties & voice channels | Party rooms with invites, roles, moderation, chat, member lists, media stage; zone voice-channel presence | Clerk + Supabase live backend + WebRTC |
| Calls & Watch Party | Native WebRTC mesh calls (default 6 participants, hard cap 8), mute/camera/screen-share controls, in-call chat, host controls, call PiP; synchronized YouTube/Vimeo/direct-video Watch Party | Clerk + Supabase live backend + WebRTC |
| Livestreams | WebRTC streamer-to-viewer broadcast with a 20-viewer default cap at `/streams/setup` and `/streams/live/:externalId` | Clerk + Supabase live backend + WebRTC |
| Replay library | Streams library and replay player UI with highlights, notes, reactions, and saved clips | Local/seed workspace data; recording pipeline is not wired |
| Music | Built-in Web Audio synth tracks, local audio file/custom URL playback, queue/shuffle/repeat, EQ presets, visualizer; Jamendo search/discovery; liked tracks and playlists | Playback is browser-native; Jamendo needs `jamendo` Edge Function; library sync uses `music.*` |
| Study Zone | `/zones/study` with curated quizzes, weak-topic review, focus timer settings, missions, local dashboard/analytics, and study file list | Mostly local; file list uses `study-files` Edge Function; AI tutor is disabled |
| WryxOS Dev Zone | `/dev-zone` runs an in-browser WryxOS desktop with window manager, virtual filesystem, WryxCode, Wryxterm, File Manager, Browser, Settings, System Monitor, and WryxPKG | Frontend + Rust/WASM binaries in `public/`; optional Windows companion |
| WryxStudio Design Zone | `/design-zone` launches WryxStudio: layers, brush/eraser/shapes/line/fill/eyedropper/text tools, blend modes, adjustments, undo/redo, image import, PNG export | Rust compiled to WebAssembly (`public/wryxstudio.wasm`) |
| Admin console | Role-gated `/admin`, `/admin/users`, `/admin/moderation`, `/admin/streams` screens | Client-side role guard active; screens currently operate on local workspace state |
| WryxBridge companion | Windows loopback WebSocket companion exposing WSL shells, WSL filesystem operations, telemetry, Ubuntu APT management, WSLg app launching, and allowlisted Windows app launching | Separate Node.js/TypeScript process in `companion/windows/` |

### Current Implementation Status

**Works without external services**

- Public marketing/site routes and routing/auth guards.
- Local on-device accounts and per-account workspace persistence in `localStorage` (key `wryxhub_workspace_v6:<accountId>`).
- Local workspace screens, music synth/audio playback, Study quizzes and focus UI, WryxOS, and WryxStudio.
- WebRTC UI and peer mesh logic run in the browser, but real cross-user calls need signaling through the live backend.

**Requires Clerk + Supabase configuration**

- Live accounts, friends, presence, inbox threads/messages, zones, crews, parties, voice channels, calls, Watch Party state, live streams, and music likes/playlists.
- Supabase Realtime subscriptions, Storage uploads, and Edge Function calls.
- Without Clerk configured, the Supabase backend is intentionally inactive even if Supabase variables are present.

**Local, demo, or prototype surfaces**

- **Admin console:** uses workspace state arrays (`adminUsers`, `safetyQueue`, `modReports`, etc.); it does not currently call the backend `admin.*` actions. A fresh account starts with empty admin arrays.
- **Replay library/player:** reads seeded `ReplayClip` data from workspace state; the player simulates playback over a thumbnail image. The backend has `streams.createClip`/`processClip`, but no client recording/upload pipeline calls them.
- **Study Zone:** curated quiz banks and progress live in component state; focus settings and theme are stored locally. `studyAiTutorAvailable` is hard-coded to `false`, and the leaderboard receives an empty list.
- **Study backend tables:** migrations define study/quiz/AI usage tables and a `listStudyFiles` action, but the current UI does not persist quiz attempts or focus logs to them.
- **TURN relay:** the `signaling.getTurnCredentials` Edge Function action and `TURN_*` server settings exist, but the current frontend uses public STUN servers only (`src/lib/webrtc/iceServers.ts`).

**Not implemented in the current codebase**

- A Hal-style AI companion or general AI meeting assistant.
- Calendar or scheduled-meeting backend (the UI has local meeting cards only).
- Live captions, transcripts, or meeting recording/transcription.
- Client-side livestream recording or replay generation.
- A bundled Node/Express REST server for the root app. The legacy `/api/*` client in `src/api/client.ts` has no corresponding server in the root application and is used only by the Study Zone for file listing/AI tutor calls.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19.1, TypeScript 5.9, Vite 7.1, React Router 7, Tailwind CSS 4 (`@tailwindcss/vite`) |
| UI & motion | Radix UI primitives, Lucide icons, Framer Motion, GSAP, Anime.js, Lenis, React Three Fiber/Drei, Rive |
| State & persistence | React state/context + per-account `localStorage`; optional Supabase live bridge |
| Authentication | Clerk (`@clerk/react`) optional; local browser account fallback |
| Backend | Supabase PostgreSQL, Row Level Security, Supabase Realtime (Postgres Changes), Storage, Deno Edge Functions |
| Integrations | Jamendo music API proxy, Resend transactional email, optional Upstash Redis cache, optional PostHog analytics |
| Realtime media | Browser WebRTC (`RTCPeerConnection`), mesh calls, stream signaling tables; public STUN by default |
| Native/WASM | Rust/WASM WryxStudio (`wryxstudio/`); WryxOS/Kernext Rust crates (`wryxos/core`, `wryxos/kernext-core`) with prebuilt files in `public/` |
| Companion | Node.js/TypeScript Windows companion with `ws` and `node-pty` for WSL ConPTY integration |
| Testing | Node test runner through `tsx --test src/utils/*.test.ts` |

## Architecture

```text
Browser (React SPA)
  ├─ local-first workspace state (localStorage, per account)
  ├─ auth: Clerk (when configured) or local on-device accounts
  ├─ Supabase bridge
  │    ├─ Edge Function `api` (POST { fn, args }) ──► PostgreSQL (service role)
  │    ├─ Supabase Realtime (Postgres Changes)
  │    ├─ Supabase Storage buckets
  │    ├─ Edge Functions `jamendo` and `study-files` (public GET)
  │    └─ Clerk JWT verification inside Edge Functions
  ├─ WebRTC calls / parties / livestreams (signaling via Supabase)
  ├─ WryxOS Dev Zone (virtual FS, apps, Rust/WASM kernel adapters)
  ├─ WryxStudio Design Zone (Rust/WASM image editor)
  └─ optional WryxBridge companion (Windows ↔ WSL loopback bridge)
```

### Frontend

- `src/main.tsx` mounts `BrowserRouter`, auth providers, optional Supabase bridge, PostHog, the call engine provider, public routes, auth routes, and one catch-all `WorkspaceRoute`.
- `src/App.tsx` owns workspace state and composition. URL paths are the source of truth for the active screen (`src/routes/paths.ts`); views are lazy-loaded and wrapped in `ScreenErrorBoundary`.
- Workspace data is saved per account under `localStorage` key `wryxhub_workspace_v6:<accountId>`. New accounts start from `createFreshState()` with their own profile and default zones.
- `src/lib/backend.ts` defines the `BackendActions` bridge. `src/lib/backendSupabase.tsx` implements it when live mode is active and falls back to no-op local behavior otherwise. Backend values override local/seed state when present.

### Backend and security boundaries

- `supabase/functions/api` is a single Edge Function router. Clients send `POST { "fn": "module.action", "args": { ... } }`; handlers live in `supabase/functions/api/core/`.
- The API verifies Clerk session JWTs server-side using Clerk JWKS (`jose`), derives caller identity from verified claims, and executes database operations with the Supabase service-role client. Clients using Supabase hold only the publishable key and have SELECT-only RLS policies; all writes go through `api`.
- The only unauthenticated `api` action is `users.checkUsernameAvailable` (used by sign-up). `jamendo` and `study-files` are public GET Edge Functions with CORS enabled.
- `supabase/config.toml` configures `verify_jwt = false` for the Edge Functions because they perform their own auth checks.
- Optional Upstash Redis caching in `api` caches non-write action results for 30 seconds. Write detection is based on action-name prefixes; server-side cache invalidation on writes is currently a no-op.
- Client calls go through `invokeApi` in `src/lib/supabase/api.ts`: 10-second default timeout, maximum 8 concurrent Edge Function requests per tab, in-flight deduplication/cache (15s) for reads marked `dedupe: true`, and retries with jitter for transient network/5xx failures. Non-dedupe writes invalidate the client cache for their module.
- `src/lib/supabase/live.ts` keeps queries fresh with Supabase Realtime Postgres Changes, a 5-second fallback poll while not subscribed, a 30-second safety poll while connected, and refresh on focus/online/manual events.

### WebRTC, calls, and streams

- Native browser WebRTC lives in `src/hooks/useWebRTC.ts`, `src/hooks/useStream.ts`, and `src/lib/webrtc/`.
- Calls use one `RTCPeerConnection` per remote participant with signaling stored in `call_signals`; the server defaults to 6 participants and caps calls at 8.
- Livestreams use separate `stream_signals` and stream tables; the streamer defaults to 20 concurrent viewers, enforced by `streams.*` actions.
- Default ICE servers are public STUN servers (`DEFAULT_ICE_SERVERS` in `src/lib/webrtc/iceServers.ts`). TURN credential minting exists on the server but is not currently requested by the frontend.

### Shared rules and native modules

- `shared/` contains pure rules (`partyRules`, `crewRules`, `jamendo`, `participantResolver`, `signalRetention`) imported by the frontend and mirrored in `supabase/functions/_shared/`. Keep both copies in sync.
- `src/devzone/wryxos/` contains the in-browser WryxOS implementation; `wryxos/core` and `wryxos/kernext-core` contain Rust sources for its WASM artifacts.
- `src/devzone/wryxstudio/` is the UI shell and WASM loader for the Rust engine in `wryxstudio/src/`.
- `companion/windows/` is a separate Node.js/TypeScript package for the Windows companion.

### Project Structure

```text
.
├── src/
│   ├── main.tsx                 # router, providers, auth/admin guards
│   ├── App.tsx                  # workspace state and screen composition
│   ├── types.ts
│   ├── routes/paths.ts          # screen ↔ URL mapping
│   ├── views/                   # lazy-loaded workspace screens
│   ├── components/              # calling, study, guest site, music, auth, party UI
│   ├── lib/                     # auth, backend bridge, supabase/, webrtc/, party, posthog
│   ├── hooks/                   # useWebRTC, useStream, and related hooks
│   ├── api/                     # client.ts (Study/legacy REST), jamendo.ts
│   ├── devzone/wryxos/          # in-app WryxOS desktop
│   ├── devzone/wryxstudio/      # WryxStudio UI + WASM loader
│   ├── data/                    # seed/default workspace data
│   ├── utils/                   # pure logic + *.test.ts tests
│   └── assets/                  # images/styles referenced by the app
├── supabase/
│   ├── migrations/              # schema, RLS/storage/realtime, streams schema
│   ├── functions/
│   │   ├── api/                 # index.ts router + core/*.ts action modules
│   │   ├── jamendo/             # public Jamendo read proxy
│   │   ├── study-files/         # public Study file list with signed URLs
│   │   └── _shared/             # Edge DB adapter/stubs + mirrored shared rules
│   └── config.toml
├── shared/                      # rules shared with Edge Functions (mirrored)
├── companion/windows/           # WryxBridge Windows companion (own package.json)
├── wryxos/                      # standalone WryxOS app + Rust core/kernext crates
├── wryxstudio/                  # Rust/WASM design engine crate
├── public/                      # static assets and prebuilt WASM binaries
├── docs/                        # technical notes; some predate current implementation
├── study/                       # standalone study experiment (not in root build)
├── nginx.conf                   # static SPA nginx deployment config
├── vercel.json                  # Vercel build/output/rewrite config
├── vite.config.ts
├── package.json / pnpm-lock.yaml
└── .env.example
```

Additional `design/` and `rust/` directories contain standalone design assets/experiments and are not part of the root app build. The root `package.json` does not include `wryxos/`, `study/`, `companion/windows/`, or Rust crates in the Vite build.

## Getting Started

### Prerequisites

- **Node.js 20.19+ or 22.12+** (required by Vite 7)
- **pnpm** and Git
- Optional: **Supabase CLI** for applying migrations and deploying Edge Functions
- Optional: **Rust** with the `wasm32-unknown-unknown` target to rebuild WryxStudio
- Optional: Windows + WSL for the WryxBridge companion

### 1. Clone and install

```bash
git clone https://github.com/PrinceDeveloper-hub/WryxHub.git
cd WryxHub
pnpm install
```

### 2. Run locally in local-first mode

You can start the app immediately without creating an `.env.local` file:

```bash
pnpm dev
```

Open `http://localhost:5173`. In this mode Clerk is disabled, accounts are stored in the browser, and workspace data stays in `localStorage`. Calls/parties/streams and live chat require the backend configuration below.

### 3. Enable Clerk + Supabase (optional live backend)

1. Create a Clerk application and a Supabase project.
2. Configure Clerk as a third-party auth provider in Supabase so Clerk session tokens carry the `authenticated` role and Clerk user ID expected by RLS.
3. Apply the database migrations and deploy the Edge Functions from this repository:

```bash
supabase db push
supabase functions deploy api jamendo study-files
supabase secrets set \
  AUTH_THIRD_PARTY_CLERK_DOMAIN="https://your-clerk-instance.clerk.accounts.dev" \
  CLERK_SECRET_KEY="sk_test_your_clerk_secret" \
  JAMENDO_CLIENT_ID="your_jamendo_client_id" \
  RESEND_API_KEY="re_your_resend_key" \
  APP_SITE_URL="https://your-app.example"
```

`SUPABASE_SERVICE_ROLE_KEY` is injected automatically by Supabase into Edge Functions. Never expose it to the browser. The migrations create the `avatars`, `community-images`, `inbox-attachments`, and `study-files` buckets and their policies.

4. Copy the environment template and fill in placeholder values:

```bash
cp .env.example .env.local
```

On PowerShell:

```powershell
Copy-Item .env.example .env.local
```

5. Start the dev server:

```bash
pnpm dev
```

> Vite loads `.env.development.local` before `.env.local` in development. If Clerk appears disabled despite your setup, check for an overriding `.env.development.local`. Never commit `.env.local` or any real secret.

### Environment Variables

#### Frontend (`.env.local`, exposed through `VITE_*`)

| Variable | Required | Purpose |
|---|---|---|
| `VITE_CLERK_PUBLISHABLE_KEY` | For Clerk/live mode | Enables Clerk authentication. If unset, the app uses local on-device accounts and keeps Supabase disabled. |
| `VITE_SUPABASE_URL` | For live mode | Supabase project URL (`https://<project-ref>.supabase.co`). |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | For live mode | Supabase publishable/anon key. Safe for browser use with RLS. |
| `VITE_ADMIN_EMAILS` | Optional | Comma-separated emails allowed to open `/admin` routes, in addition to Clerk `publicMetadata.role === "admin"`. Legacy alias: `VITE_CLERK_ADMIN_EMAILS`. |
| `VITE_API_BASE_URL` | Optional | Base URL for a proxy serving `/api/*`. Used as the Jamendo proxy base and the fallback base for Study files when Supabase is not configured. |
| `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST` | Optional | PostHog analytics initialization when a key is provided. Host defaults to `https://us.i.posthog.com`. |
| `VITE_WRYXPKG_REGISTRY_URL` | Optional | HTTP(S) JSON catalog URL for the WryxOS WryxPKG app. Falls back to the bundled catalog if unreachable. |
| `VITE_UPSTASH_REDIS_REST_URL`, `VITE_UPSTASH_REDIS_REST_TOKEN` | Optional helper | Browser-side Upstash helper in `src/lib/redis.ts`; not required by core app flows. Avoid exposing privileged tokens in `VITE_*`. |

#### Supabase Edge Function secrets (`supabase secrets set`)

| Variable | Required | Purpose |
|---|---|---|
| `AUTH_THIRD_PARTY_CLERK_DOMAIN` | Yes for authenticated `api` actions | Clerk issuer/frontend API origin used to fetch JWKS and verify RS256 JWTs. Fallbacks read by the function: `CLERK_JWT_ISSUER_DOMAIN`, `CLERK_FRONTEND_API_URL`. |
| `CLERK_SECRET_KEY` | Recommended | Lets `api` fetch Clerk display names and emails server-side. Without it, identity falls back to JWT claims when available. |
| `JAMENDO_CLIENT_ID` | Yes for Jamendo discovery | Jamendo public API client ID used by the `jamendo` Edge Function. |
| `RESEND_API_KEY` | For email actions | Sends transactional emails from `emails.*` actions via Resend. |
| `APP_SITE_URL` | Optional | Base URL used in transactional email links. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional | Enables the 30-second read cache in `api`. Legacy names `UPSTASH_REDIS_URL`/`UPSTASH_REDIS_TOKEN` are also supported. |
| `TURN_SECRET`, `TURN_DOMAIN`, `TURN_TTL` or `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Optional, not used by current client | Read by `signaling.getTurnCredentials`; the frontend currently uses public STUN only. |
| `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL` | Injected by Supabase | Runtime credentials for Edge Functions. Never put these in `.env.local` or `VITE_*`. |

Safe placeholder example:

```dotenv
# ---- Frontend (.env.local) ----
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key

# Optional frontend settings
# VITE_ADMIN_EMAILS=admin@example.com
# VITE_API_BASE_URL=
# VITE_POSTHOG_KEY=phc_your_key
# VITE_POSTHOG_HOST=https://us.i.posthog.com
# VITE_WRYXPKG_REGISTRY_URL=https://example.com/wryxpkgs.json

# ---- Supabase Edge Function secrets ----
AUTH_THIRD_PARTY_CLERK_DOMAIN=https://your-clerk-instance.clerk.accounts.dev
CLERK_SECRET_KEY=sk_test_your_key
JAMENDO_CLIENT_ID=your_jamendo_client_id
RESEND_API_KEY=re_your_key
# APP_SITE_URL=https://your-app.example
# UPSTASH_REDIS_REST_URL=https://your-db.upstash.io
# UPSTASH_REDIS_REST_TOKEN=your_token
```

### Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start the Vite development server |
| `pnpm build` | Type-check (`tsc -b`) and build the production bundle into `dist/` |
| `pnpm preview` | Preview the production build locally |
| `pnpm typecheck` | Run TypeScript project references without emitting build output |
| `pnpm test` | Run pure-logic tests in `src/utils/*.test.ts` using `tsx --test` |
| `pnpm build:studio` | Rebuild `public/wryxstudio.wasm` from the Rust crate (requires Rust + `wasm32-unknown-unknown`) |
| `pnpm build:wasm` | Declared as `bash wryxos/build.sh`; that script is not present in this checkout. Prebuilt WryxOS artifacts live in `public/`. |

Testing notes:

- There is no lint script in `package.json`; use `pnpm typecheck` and `pnpm test`.
- Some tests import TypeScript directly from `companion/windows/`. Install companion dependencies first if the full suite cannot resolve `ws`:

```bash
cd companion/windows
pnpm install --frozen-lockfile
cd ../..
pnpm test
```

- Run a single test file with `pnpm exec tsx --test src/utils/username.test.ts`.

### Optional Components

**WryxBridge Windows companion**

```powershell
cd companion/windows
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

The companion listens on `ws://127.0.0.1:9443` by default, allows configured local origins, and speaks protocol `1.1`. See `companion/windows/README.md` for pairing, TLS, WSL, and auto-start details. To install a login-start launcher, run `pnpm build` and then `pnpm install-companion`.

**WryxStudio WASM build**

```bash
pnpm build:studio
```

`wryxstudio/build.sh` ensures the `wasm32-unknown-unknown` target is available, runs a release Cargo build, and copies `wryxstudio.wasm` into `public/`. The prebuilt `public/wryxstudio.wasm` is already checked in.

## Routes

| Route | Screen |
|---|---|
| `/`, `/manifesto`, `/arsenal`, `/signal` | Public guest site |
| `/login`, `/signup`, `/sso-callback`, `/admin/login` | Authentication routes |
| `/app`, `/app/*` | Legacy redirects to `/overview` or `/zones/:slug` |
| `/overview` | Workspace overview |
| `/inbox` | Inbox / direct threads |
| `/friends` | Friends, requests, suggestions |
| `/discover` | Discover crews and creators |
| `/party`, `/parties`, `/party/:partyId`, `/crew` | Party hub / party room |
| `/streams` | Streams and replay library |
| `/streams/setup` | Create a livestream |
| `/streams/live/:externalId` | Live stream watch/streamer room |
| `/streams/:replayId` | Replay player (workspace/seed data) |
| `/music`, `/music/discover`, `/music/library` | Music view, Jamendo discovery, library |
| `/music/artists/:id`, `/music/albums/:id` | Jamendo artist and album views |
| `/zones/:slug` | Zone dashboard; `/zones/study` opens Study Zone (`?tab=...` selects tabs); `/zones/dev` and `/zones/design` open their dedicated zones |
| `/dev-zone` | WryxOS Dev Zone |
| `/design-zone` | WryxStudio Design Zone |
| `/call`, `/call/direct` | Video/voice call screens |
| `/settings` | Workspace settings and profile |
| `/admin`, `/admin/users`, `/admin/moderation`, `/admin/streams` | Admin console (admin role required) |

Workspace routes require authentication. Admin routes also require an admin role from Clerk `publicMetadata.role === "admin"` or `VITE_ADMIN_EMAILS`.

## API Overview

The implemented backend consists of three Supabase Edge Functions. Base URL:

```text
https://<project-ref>.supabase.co/functions/v1
```

### `POST /api` — action router

Request body:

```json
{
  "fn": "module.action",
  "args": {}
}
```

Responses use `{ "result": ... }` on success and `{ "error": "message" }` on failure. `GET /api` returns a lightweight health payload:

```json
{ "ok": true, "service": "wryxhub-api", "authConfigured": true }
```

Authentication is a Clerk JWT in `Authorization: Bearer <token>` for every action except the public `users.checkUsernameAvailable` query. Action modules live in `supabase/functions/api/core/`.

| Module | Purpose | Representative actions |
|---|---|---|
| `users` | Profiles, username checks, avatars, presence | `ensureUser`, `updateAvatar`, `claimUsername`, `updatePresence`, `checkUsernameAvailable` (public) |
| `friends` | Friend requests, suggestions, DM thread creation | `getFriendsList`, `getPendingRequests`, `sendFriendRequest`, `respondToFriendRequest`, `ensureDmThread` |
| `inbox` | Direct-message threads, messages, uploads, read/mute state | `listThreads`, `getThread`, `sendMessage`, `editMessage`, `deleteMessage`, `markRead`, `generateUploadUrl` |
| `chat` | Zones, crews, crew channels, messages, reactions, presence | `listZones`, `createZone`, `createCrew`, `joinCrew`, `sendCrewChannelMessage`, `sendMessage`, `toggleReaction` |
| `calls` | Call lifecycle, roster, media state, in-call chat | `start`, `join`, `accept`, `leave`, `heartbeat`, `setMedia`, `invite`, `kickParticipant`, `transferHost` |
| `signaling` | WebRTC signaling relay and optional TURN credentials | `pendingSignals`, `sendSignal`, `acknowledgeSignals`, `cleanupCallSignals`, `getTurnCredentials` |
| `voiceChannels` | Zone voice-channel presence and media state | `list`, `join`, `heartbeat`, `leave`, `setMedia` |
| `watchParty` | Synchronized video state in calls | `get`, `create`, `control`, `end` |
| `parties` | Party rooms, invitations, membership, roles, chat | `listParties`, `getParty`, `createParty`, `joinParty`, `invitePartyMember`, `sendPartyMessage`, `endParty` |
| `music` | Liked tracks, playlists, followed artists, saved albums, playback state | `getLibrary`, `setTrackLike`, `createPlaylist`, `addPlaylistTrack`, `toggleFollowedArtist`, `toggleSavedAlbum` |
| `streams` | Livestream lifecycle, viewer slots, signaling, clip records | `listLiveStreams`, `getStream`, `createStream`, `joinStream`, `sendStreamSignal`, `createClip` |
| `study` | Study material listing | `listStudyFiles` |
| `files` | User file records and upload URLs | `generateUploadUrl`, `saveFile`, `listUserFiles`, `deleteFile` |
| `emails` | Transactional email actions | `sendInviteEmail`, `sendReportNotification`, `sendRoomInvite` |
| `workspace` | Workspace/member/room/report operations | `getWorkspaceData`, `inviteMember`, `setMemberRole`, `createRoom`, `setReportState`, `updateSettings` |
| `admin` | Admin data and moderation actions | `getAdminData`, `inviteMember`, `setMemberRole`, `setReportState`, `createRoom`, `endRoom` |

<details>
<summary>All exported API actions</summary>

- **users:** `syncClerkUser`, `checkUsernameAvailable`, `getViewerProfile`, `ensureUser`, `upsertCurrentUser`, `updateAvatar`, `registerUser`, `claimUsername`, `updatePresence`, `updateUserPresence`, `getUserByClerkId`, `getUserByEmail`, `getCurrentUser`
- **friends:** `getFriendsList`, `getPendingRequests`, `getSuggestedUsers`, `sendFriendRequest`, `respondToFriendRequest`, `ensureDmThread`, `acceptFriendRequest`, `declineFriendRequest`, `cancelFriendRequest`, `removeFriend`
- **inbox:** `listThreads`, `generateUploadUrl`, `getThread`, `unreadCount`, `sendMessage`, `editMessage`, `deleteMessage`, `markRead`, `setMuted`, `repairLegacyDmThreads`
- **chat:** `listZones`, `listMessages`, `listCrews`, `getCrewDetails`, `listCrewInvitations`, `listCrewChannelMessages`, `createCrew`, `updateCrewSettings`, `joinCrew`, `leaveCrew`, `inviteCrewMember`, `respondCrewInvitation`, `removeCrewMember`, `setCrewMemberRole`, `transferCrewOwnership`, `deleteCrew`, `createCrewChannel`, `sendCrewChannelMessage`, `heartbeatCrewPresence`, `leaveCrewPresence`, `sendMessage`, `toggleReaction`, `createZone`, `deleteZone`
- **calls:** `listActive`, `incomingFor`, `permissionFor`, `getByClientKey`, `listMessages`, `start`, `join`, `accept`, `decline`, `leave`, `heartbeat`, `setMedia`, `end`, `invite`, `kickParticipant`, `transferHost`, `sendMessage`
- **signaling:** `pendingSignals`, `sendSignal`, `acknowledgeSignals`, `cleanupCallSignals`, `getTurnCredentials`
- **voiceChannels:** `list`, `join`, `heartbeat`, `leave`, `setMedia`
- **watchParty:** `get`, `create`, `control`, `end`
- **music:** `getLibrary`, `setTrackLike`, `createPlaylist`, `updatePlaylist`, `deletePlaylist`, `addPlaylistTrack`, `removePlaylistTrack`, `setRecentlyPlayed`, `getRecentlyPlayed`, `toggleFollowedArtist`, `getFollowedArtists`, `toggleSavedAlbum`, `getSavedAlbums`
- **parties:** `listParties`, `getParty`, `listPartyInvitations`, `listPartyMessages`, `createParty`, `joinParty`, `leaveParty`, `heartbeatParty`, `updatePartySettings`, `setPartyMemberRole`, `removePartyMember`, `transferPartyOwnership`, `endParty`, `invitePartyMember`, `respondPartyInvitation`, `sendPartyMessage`, `editPartyMessage`, `deletePartyMessage`, `cleanupParties`
- **streams:** `listLiveStreams`, `getStream`, `createStream`, `endStream`, `joinStream`, `leaveStream`, `sendStreamSignal`, `processClip`, `createClip`
- **study:** `listStudyFiles`
- **files:** `createDemoUser`, `generateUploadUrl`, `saveFile`, `listUserFiles`, `deleteFile`
- **emails:** `sendInviteEmail`, `sendReportNotification`, `sendRoomInvite`
- **workspace:** `getWorkspaceData`, `inviteMember`, `setMemberRole`, `setMemberStatus`, `removeMember`, `createRoom`, `endRoom`, `setReportState`, `updateSettings`
- **admin:** `getAdminData`, `inviteMember`, `setMemberRole`, `setMemberStatus`, `removeMember`, `createRoom`, `endRoom`, `setReportState`, `updateSettings`

</details>

### `GET /jamendo` — music discovery proxy

Public GET proxy to Jamendo using `JAMENDO_CLIENT_ID`; no Clerk token is required, though the client sends Supabase headers when available. With `VITE_API_BASE_URL`, the client prefixes these paths with `/api/music/jamendo`.

| Endpoint | Purpose |
|---|---|
| `GET /jamendo/status` | Reports provider configuration and endpoint list |
| `GET /jamendo/discover` | Curated discovery sets: playlists, popular tracks, new releases, artists, albums (cached) |
| `GET /jamendo/search?q=&type=tracks\|artists\|albums\|all&limit=&offset=&tag=` | Search Jamendo catalog |
| `GET /jamendo/tracks/:id` | Track details |
| `GET /jamendo/tracks/:id/stream` | Stream URL and license metadata for a track |
| `GET /jamendo/artists/:id` | Artist details and tracks |
| `GET /jamendo/albums/:id` | Album details and tracks |
| `GET /jamendo/callback` | OAuth callback landing that reports OAuth is not used |

### `GET /study-files` — Study file listing

Public GET endpoint that returns up to 100 rows from `study_files` for a requested zone (`?zone=study` by default), including a signed URL when a storage file is present:

```json
{ "files": [] }
```

### Legacy REST client

`src/api/client.ts` contains a thin client for `/api/overview`, `/api/inbox`, `/api/crew`, `/api/streams`, `/api/music`, `/api/settings`, `/api/admin`, `/api/zones/*`, and `/api/zones/study/*` routes. No server for those routes is part of the root application; only the Study Zone imports this client, and its `study.files` method uses the `study-files` Edge Function when Supabase is configured, while `study.askTutor` is disabled (`studyAiTutorAvailable = false`).

## Deployment

### Frontend (static SPA)

```bash
pnpm build
```

The output is written to `dist/`. `vite.config.ts` includes a post-build plugin that copies `src/assets/` to `dist/src/assets` and prebuilt `public/wryxos_web.*` assets so root-relative URLs resolve in production.

**Vercel**

`vercel.json` is configured for the Vite framework:

- Build command: `pnpm build`
- Output directory: `dist`
- Rewrite all routes to `/index.html`

Set the required `VITE_*` variables in the Vercel project environment.

**Nginx / self-hosted**

`nginx.conf` provides a static SPA configuration:

```bash
pnpm build
# copy dist/ to /var/www/wryxhub
# install nginx.conf as /etc/nginx/conf.d/wryxhub.conf or include it
nginx -t && nginx -s reload
```

It includes SPA fallback to `/index.html`, `/healthz`, a 25 MB request body limit, security headers, and long-lived immutable caching for assets. Put it behind TLS for production. Any other static host must support SPA fallback to `/index.html`.

### Supabase backend

Deploy migrations and Edge Functions separately from the frontend:

```bash
supabase db push
supabase functions deploy api jamendo study-files
supabase secrets set AUTH_THIRD_PARTY_CLERK_DOMAIN="https://your-clerk-instance.clerk.accounts.dev"
# set the remaining required Edge Function secrets the same way
```

`supabase/config.toml` keeps `verify_jwt = false` for the functions because Clerk JWTs are verified inside the code (and `jamendo`/`study-files` are public GET endpoints).

## Future Improvements

These are implementation gaps visible in the current code, not claims of finished features:

- Wire the Admin console UI to the existing `admin.*`/`workspace.*` backend actions instead of local workspace arrays.
- Connect a real Study AI Tutor endpoint and persist quiz attempts, focus logs, and leaderboard data in the existing study tables.
- Add a livestream recording/upload pipeline so replay clips are generated from real streams instead of seed data.
- Wire TURN credentials into the WebRTC client for restrictive NAT/mobile networks; the server action and env settings already exist.
- Expand automated coverage beyond the current pure-utility tests in `src/utils/*.test.ts` to backend and UI workflows.
- Consolidate or update stale Convex-era documentation under `docs/` and `CLAUDE.md` as the codebase evolves.

## Contributing

1. Fork or branch from `main`.
2. Install dependencies with `pnpm install` (and companion dependencies if working on `companion/windows/`).
3. Keep changes consistent with the existing URL-routing and `BackendActions` bridge patterns.
4. If you change shared rules, update both `shared/` and `supabase/functions/_shared/`.
5. Add new SQL changes as migrations in `supabase/migrations/`; do not edit deployed history.
6. Run `pnpm typecheck` and `pnpm test` before opening a pull request. There is no lint script.
7. Never commit `.env.local`, Supabase service keys, Clerk secret keys, or other credentials.

Bug reports and focused pull requests are welcome via [GitHub Issues](https://github.com/PrinceDeveloper-hub/WryxHub/issues).

## Credits

WryxHub is built with open-source software and third-party services including React, Vite, TypeScript, Tailwind CSS, Supabase, Clerk, Jamendo, Resend, Lucide, Three.js/React Three Fiber, PostHog, `node-pty`, and `ws`. Repository: [`PrinceDeveloper-hub/WryxHub`](https://github.com/PrinceDeveloper-hub/WryxHub).
#   W r y x h u b  
 