# Project Knowledge

## What this is

WryxHub is a single-package Discord-style community/creator workspace SPA.
Stack: Vite 7, React 19, TypeScript 5.9, Tailwind CSS 4, pnpm. No backend server is needed for local-first mode.

Three layers:

- **UI/demo state (local-first)** — `src/App.tsx` owns workspace state, seeded from `src/data/mockData.ts`, saved per account in `localStorage` under `wryxhub_workspace_v6:<accountId>`.
- **Supabase** (optional live backend) — `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY`. Mounts only when Clerk is also configured, because the live backend needs a Clerk JWT.
- **Clerk** (optional auth) — `VITE_CLERK_PUBLISHABLE_KEY`; otherwise on-device accounts in `localStorage`.

Trust `package.json`, `src/`, `supabase/`, and `AGENTS.md` over other docs when they conflict.

Folders **not** in the root build/typecheck (run their own commands inside them):

- `supabase/` — Deno Edge Functions and SQL migrations.
- `study/` — standalone experiment with its own `package.json`.
- `companion/windows/` — separate pnpm project for the WryxBridge Windows companion (`pnpm install --frozen-lockfile`, `pnpm build`, `pnpm start`; `start` runs `dist/main.js`, so rebuild after editing `src/`).
- `wryxos/`, `wryxstudio/`, `rust/`, `design/` — Rust/WASM crates and design references.
- Root scratch files (`schema.txt`, `schema_backup.txt`, `tc.txt`, `streams-integration-checklist.ts`, etc.) are not source.

## Commands

```bash
pnpm install      # dependencies (pnpm-lock.yaml)
pnpm dev          # Vite dev server
pnpm typecheck    # tsc -b — main gate (tsconfig.app.json + tsconfig.node.json)
pnpm test         # tsx --test src/utils/*.test.ts (node:test; 30 test files)
pnpm build        # tsc -b && vite build
pnpm preview      # serve dist/
pnpm build:studio # Rust/WASM build for wryxstudio
pnpm build:wasm   # bash wryxos/build.sh (not in this checkout)
supabase db push                  # apply supabase/migrations
supabase functions deploy api jamendo study-files
```

- No lint script; do not invent `pnpm lint`. Verify with `pnpm typecheck` + `pnpm test`.
- Pure-logic tests live in `src/utils/*.test.ts`; `pnpm test` only globs that pattern. `wryxBridgeLinux.test.ts` and `wryxosCompanionSecurity.test.ts` import `companion/windows/src/*`, so install companion dependencies first or they fail with `Cannot find module 'ws'`.
- `tsc -b` is project-wide and incremental (`node_modules/.tmp`); no single-file check. `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` are on, so unused imports/params fail the build.
- Run one test file with `pnpm exec tsx --test src/utils/username.test.ts`.
- Copy `.env.example` to `.env.local`; never commit `.env.local`. Only `VITE_*` reaches the browser.
- **Env gotcha:** Vite loads `.env.development.local` over `.env.local` in dev. An empty `VITE_CLERK_PUBLISHABLE_KEY=` there disables Clerk and therefore also the Supabase live backend (silent local-only mode).

## Key locations

```text
src/
  main.tsx              providers, route guards, WorkspaceRoute catch-all
  App.tsx               workspace state, handlers, route effect, lazy views
  types.ts              shared types and WorkspaceScreen union
  routes/paths.ts       screens <-> URLs, resolveRoute, admin paths
  views/                lazy-loaded screens (incl. StudyZoneView, DevZoneView, DesignZoneView)
  pages/                guest pages and auth pages
  layouts/              layout shells (e.g. GuestLayout)
  components/           sidebars, header, auth, UserAvatar, Icon, calling, music, study
  data/mockData.ts      demo seed data and IMAGES map
  api/client.ts         REST client used only by Study Zone
  api/jamendo.ts        Jamendo client
  lib/                  auth.ts, backend.ts, backendSupabase.tsx, adminEmails.ts, theme.ts, ui.ts
  lib/supabase/         client.ts, api.ts (invokeApi), live.ts (useApiQuery)
  lib/webrtc/           signaling, streamSignaling, iceServers
  hooks/                useWebRTC.ts, useStream.ts
  utils/                pure logic and node:test files (src/utils/*.test.ts)
  devzone/wryxos/       TypeScript desktop OS
  devzone/wryxstudio/   WryxStudio UI + WASM loader
  three/                React Three Fiber scene helpers
  index.css             Tailwind tokens + clay-* utilities
  tokens.css            clay surface/shadow vars, theme scopes
shared/                 pure rules shared with Edge Functions (mirrored in supabase/functions/_shared/; update both)
supabase/
  migrations/           schema + RLS/storage/realtime + realtime fix + streams schema (4 files)
  functions/api/        one router Edge Function; modules in core/
  functions/jamendo/    public Jamendo proxy (GET)
  functions/study-files/ public Study file list + signed URLs (GET)
  functions/_shared/    db.ts, schemaMap.ts, stub.ts, mirrored shared rules
nginx.conf, vercel.json static deploy config
```

`@/*` maps to `src/*`. UI images use root-relative `/src/assets/images/...`; the `copy-unbundled-src-assets` plugin in `vite.config.ts` copies `src/assets` to `dist/src/assets` and copies `public/wryxos_web.{js,wasm}` to `dist/`. Keep it. `public/` files are served from the site root.

## Routing and navigation

- URLs are the source of truth. `src/routes/paths.ts` maps screens to paths (`/overview`, `/inbox`, `/friends`, `/discover`, `/crew`, `/parties`, `/streams`, `/streams/setup`, `/music`, `/dev-zone`, `/design-zone`, `/settings`, `/call`, `/call/direct`, `/zones/<slug>`, `/streams/live/<externalId>`, `/streams/<replayId>`, `/admin/*`).
- `src/main.tsx` mounts public guest routes (`/`, `/manifesto`, `/arsenal`, `/signal`), auth routes (`/login`, `/signup`, `/sso-callback`, `/admin/login`), the legacy `/app` redirect, and one `*` catch-all `WorkspaceRoute` so the workspace never remounts. `src/App.tsx` syncs `activeScreen` from the pathname via `resolveRoute`; switch screens by navigating with `screenPath`/`zonePath`, never by setting `activeScreen` alone.
- `/zones/<slug>` opens `dashboard`, unless the zone is `dev` → `dev-zone` or `design` → `design-zone`. `slug === 'study'` renders `StudyZoneView`; study tabs are query params (`/zones/study?tab=...`).
- Adding a screen: extend `WorkspaceScreen` in `src/types.ts` → update `PAGE_PATHS`, `PATH_TO_SCREEN`, `screenPath` in `src/routes/paths.ts` (admin screens also need `ADMIN_PATHS`) → create `src/views/XView.tsx` → lazy import + render branch in `src/App.tsx` → nav in `LeftSidebar.tsx` (or `AdminLeftSidebar.tsx`).
- Views are `React.lazy` in `App.tsx` and wrapped in `ScreenErrorBoundary`. The shell locks viewport height; panes scroll individually.

## Supabase backend

- `supabase/functions/api` is one Edge Function router: POST `{ fn: "module.action", args }`. `index.ts` imports modules from `core/`: `users`, `friends`, `inbox`, `chat`, `calls`, `signaling`, `voiceChannels`, `watchParty`, `music`, `parties`, `streams`, `admin`, `study`, `files`, `workspace`, `emails`, `b2`.
- Core modules use `query`/`mutation`/`v` from `_shared/stub.ts` and run against Postgres through the document adapter in `_shared/db.ts` (table/column/index mapping in `_shared/schemaMap.ts`). The router calls `action.handler(ctx, args)` with a service-role ctx after `resolveIdentity`. Only `users.checkUsernameAvailable` is public (`PUBLIC_ACTIONS`).
- Clients have SELECT-only RLS; all writes go through the `api` function. Never take a user id from args — derive identity from the verified JWT (`ctx.auth`/`resolveCaller`). RLS expects tokens with `role: "authenticated"` and `sub` = Clerk user id.
- `supabase/config.toml` sets `verify_jwt = false`; the `api` function verifies the Clerk JWT itself against Clerk JWKS (issuer from `AUTH_THIRD_PARTY_CLERK_DOMAIN`, fallback `CLERK_JWT_ISSUER_DOMAIN` / `CLERK_FRONTEND_API_URL`; missing scheme gets `https://`).
- Optional Upstash Redis read cache in `api/index.ts` (`UPSTASH_REDIS_REST_URL`/`_TOKEN`, legacy `UPSTASH_REDIS_URL`/`_TOKEN`): caches non-write results 30s keyed by `fn`+args. Write detection is an action-name prefix regex (`isWriteAction`); server-side write invalidation is a no-op. Mutating actions whose names are not write-prefixed (e.g. `calls.join`, `streams.leaveStream`, `users.claimUsername`) can return cached results; keep mutating names write-prefixed or extend the regex. Reads can stay stale up to 30s after writes when Redis is on.
- Edge Function secrets (`supabase secrets set ...`, never `VITE_*`): `AUTH_THIRD_PARTY_CLERK_DOMAIN`, `CLERK_SECRET_KEY`, `RESEND_API_KEY`, `JAMENDO_CLIENT_ID`, optional `TURN_*`, `APP_SITE_URL`, optional Upstash vars. `SUPABASE_SERVICE_ROLE_KEY` is injected by Supabase.
- `jamendo` proxies Jamendo (`JAMENDO_CLIENT_ID`); `study-files` serves the Study file list with signed URLs. Both are public GET with CORS.
- Storage buckets: `avatars`, `community-images`, `inbox-attachments`, `study-files`; uploads go direct to Supabase Storage (15 MB cap).
- `shared/` (`partyRules`, `crewRules`, `jamendo`, `participantResolver`, `signalRetention`) is imported by the frontend and mirrored in `supabase/functions/_shared/`. Update both copies when changing rules.

## Supabase calls, caching, timeouts

- `src/lib/supabase/client.ts` creates the client (Clerk JWT via `accessToken`, `persistSession: false`). The Clerk token also goes to `realtime.setAuth()` (refreshed every 30s).
- `invokeApi` (`src/lib/supabase/api.ts`) races every call with a 10s default timeout (`BackendApiError`; override with `options.timeoutMs`) and caps concurrent Edge Function calls at 8 per tab. Only reads passing `{ dedupe: true }` are coalesced in-flight, client-cached 15s, and retried twice with jittered backoff on transient 5xx/network errors. Non-dedupe calls invalidate the client cache for their module.
- `src/lib/supabase/live.ts` (`useApiQuery`) subscribes to Supabase Realtime Postgres Changes, has a 5s fallback poll while not subscribed, a 30s safety poll while connected, and refreshes on focus/online/manual events.
- `backendSupabase` also wraps calls in `withTimeout(..., 8000)`; `src/pages/Login.tsx` uses 5s timeouts. Add a timeout guard to any new caller that can hang.
- `src/lib/backend.ts` defines the UI↔backend bridge (`BackendActions`) plus no-op fallback; `src/lib/backendSupabase.tsx` implements it and falls back to local demo on errors. Backend data overrides demo state when present (`backendInbox ?? state.inbox`).
- Keep client and server checks in sync: the UI must never offer actions the backend will reject, and `/admin/*` checks must match on both sides. Never trust a client-supplied role.

## Auth

- `src/lib/auth.ts` exports one `useAuth` (picked once at build time). Screens use it, `useLocalAuth`, or `clerkConfigured`; never read session storage keys directly.
- **Clerk mode:** `main.tsx` mounts `ClerkProvider` (+ `SupabaseAuthBridge` + `SupabaseBackendGate` when Supabase is configured). `/login` and `/signup` → `src/pages/Login.tsx`; `/admin/login` → `src/components/auth/ClerkSignInForm.tsx`.
- **Local mode:** `LocalAuthProvider`; accounts via `/signup` hashed into `wryx-accounts`; session `wryx-session`; legacy `freebuff-*` keys purged at module load; no demo accounts ship. Local mode sends no Clerk JWT, so Supabase stays off.
- Admin = Clerk `publicMetadata.role === "admin"` or email in `VITE_ADMIN_EMAILS` (`VITE_CLERK_ADMIN_EMAILS` legacy alias; `src/lib/adminEmails.ts`). In local mode the allowlist is the only way — add your email to `.env.local` before creating that account.
- Route guards: `RequireAuth` in `main.tsx` (workspace needs a session; `/admin/*` needs `role === "admin"`). Roles are `"admin" | "user"`; new accounts start as `user`.
- Clerk requires username + phone + 8+ char password; signup requires email/SMS verification.
- Password rules: `MIN_PASSWORD_LENGTH = 8` and 0–4 score in `src/utils/passwordStrength.ts`; `PasswordStrengthMeter.tsx` renders the four-bar signal.
- Dev self-heal: a stale `__clerk_db_jwt` cookie causes 401 `dev_browser_unauthenticated`; startup/fetch guard clears cookies and reloads once. Manual fix: clear cookies/localStorage for the dev origin.

## Music, parties, calls, streams

- **Music** uses Jamendo via the `jamendo` Edge Function; `INITIAL_MUSIC_TRACKS` is empty. Playback never autoplays; engine in `src/utils/musicEngine.ts`. Shared helpers in `shared/jamendo.ts` (mirrored).
- **Parties / Crews:** `src/lib/party.ts`, `core/parties.ts`, `core/chat.ts`; rules in `shared/{partyRules,crewRules}.ts`. A party's `externalId` is also its `callRooms.clientKey`, so joining a party joins its WebRTC room.
- **Calls:** native WebRTC P2P mesh (2–8 people), one `RTCPeerConnection` per remote participant (`src/lib/webrtc/*` + `src/hooks/useWebRTC.ts`). `src/lib/webrtc/signaling.ts` stores SDP/ICE in `call_signals`; address participants by participant document id, never client-supplied user ids. `src/lib/pip/callPip.ts` = call PiP; `src/components/calling/CallEngineProvider.tsx` owns the call engine. `useWebRTC` logs `[webrtc] …` transitions — check the console for one-way/no audio.
- Voice channels reuse rooms (`clientKey` `voice-<zone externalId>`, scope `voice-channel`) with `voice_channel_presence` heartbeats (60s TTL).
- Public STUN by default (`src/lib/webrtc/iceServers.ts`). TURN credentials are minted server-side by `signaling.getTurnCredentials` when `TURN_*` is set, but the current client does not request them.
- **Streams & Replays:** separate from Party/call signaling. `src/utils/streams.ts` caps rooms at `DEFAULT_MAX_VIEWERS = 20` (recording peer excluded). `20261222000002_streams_schema.sql` owns `stream_rooms`, `stream_viewers`, `stream_signals`, `stream_clips`, `stream_recordings`, `stream_rate_limits`; `core/streams.ts` is the API authority for capacity and state. Realtime/signaling scope is `stream-<external_id>` (room `wryxhub-stream-<sanitized clientKey>`); never touch Party tables or `call_signals`. `src/lib/webrtc/streamSignaling.ts` retries signaling with delays `[250, 750]` (hangup/media-update non-retryable). Routes: `/streams`, `/streams/setup`, `/streams/live/<externalId>`, `/streams/<replayId>`, `/admin/streams`; engine `src/hooks/useStream.ts`. Replay recording/clip upload pipeline is not wired to the server actions yet.

## Study Zone and Dev Zone

- Study Zone is the only importer of `src/api/client.ts`. File list comes from the `study-files` Edge Function; other routes need `VITE_API_BASE_URL`. `studyAiTutorAvailable = false` (`POST /api/zones/study/ai-tutor` returns 501). Quizzes/progress/focus live in local state; the study backend tables are not written by the current UI.
- `src/devzone/wryxos/` is a TypeScript desktop OS (boot cinematic → boot manager → desktop). Rust/WASM pieces (`public/wryxos_web.*`, `src/devzone/wasmBridge.ts`) are legacy and not imported by the desktop. `DesignZoneView` mounts `src/devzone/wryxstudio/WryxStudio.tsx` using `public/wryxstudio.wasm`.
- **WryxOS Linux integration:** real Ubuntu WSL goes through `companion/windows` only (browser cannot call WSL). Protocol version `1.1` must match in `src/devzone/wryxos/system/companion.ts` and `companion/windows/src/types.ts`. WryxFS virtual locations are browser-only and must stay labeled as such — never report Linux success from demo data.

## Styling, icons, avatars, presence

- Tailwind 4; `src/index.css` imports `./tokens.css`. Tokens: `--color-dark-*`, `--font-*`, `--spacing-gutter-*`; clay surface vars and `.clay-surface-*` / theme scopes in `src/tokens.css`. `@utility` helpers: `clay-panel`, `clay-card`, `clay-pill`, `clay-inset`, `clay-btn-primary`, `clay-btn-teal`, `clay-btn-danger`, `duration-state-change`, `no-scrollbar`. Reuse them; no raw hex or arbitrary spacing in app UI. Scoped cinematic CSS (`boot.css`, `study.css`) is the exception.
- Icons: `src/components/Icon.tsx` renders Lucide SVGs from a name map (`ICON_MAP`); no icon fonts or ligatures. Shared class strings in `src/lib/ui.ts`.
- Avatars: `<UserAvatar userId={...} />` (`src/components/UserAvatar.tsx`) is the one renderer. It resolves images from `AvatarDirectoryProvider` by primary `users` id, cache-busts via `?t=<avatarUpdatedAt>` (`withAvatarCacheBust` in `src/utils/avatar.ts`), and falls back to initials. Pass `userId`, not snapshot URLs. Settings upload → `backend.actions.updateAvatar()` → `users.updateAvatar` patches `avatarUrl` + `avatarUpdatedAt`. Persist user references, not images (`authorUserId`, thread member `userId`); `inbox.ts` hydrates avatars on read.
- Presence: one source of truth — `resolvePresence` / `isUserOnline` / `presenceLabel` in `src/utils/username.ts`, with a 45s staleness gate mirroring server `presenceOf` in `supabase/functions/api/core/lib/userHelpers.ts`. Dots, labels, online counts and the Friends filter read from it — never raw `friend.status`.

## Gotchas

- Workspace state is stored per account under `wryxhub_workspace_v6:<accountId>` (`accountId` = Clerk `user_…` or local email); a new account never loads another account's workspace. Older buckets (`wryxhub_workspace_v4`, every `wryxhub_workspace_v5:*`) are deleted on load, not migrated. A bad shape sticks — clear that account's key to reset. Blob URLs are stripped on save. Helpers: `src/utils/workspaceStorage.ts`.
- A brand-new account starts from `createFreshState()` in `App.tsx`: own profile, default zone catalog (`ownDefaultZones` in `src/utils/freshWorkspace.ts`), no history, and empty admin arrays. Backend rows keyed by `ownerKey` keep accounts isolated.
- Other storage keys: `wryx-session`, `wryx-accounts`, theme keys (`wryxhub-theme`, `wryx-theme`, `freebuff-theme`).
- `src/main.tsx` reloads once on `vite:preloadError` (throttle key `wryxhub:preload-reload-at`) and in dev self-heals a stale Clerk dev-browser token; keep the reload throttles.
- Vite dev sends `Cache-Control: no-store`; watcher ignores `.tmp-chrome/` and `.tmp-*` (Windows-locked headless Chrome); dev startup unregisters stale service workers and clears `wryxos-cache-*` — keep all of it.
- Deploy is static: `pnpm build` → copy `dist/` to `/var/www/wryxhub` with root `nginx.conf` (SPA fallback `try_files $uri $uri/ /index.html`, `/healthz`, 25 MB upload limit, immutable `/assets/`). `vercel.json` uses Vite, runs `pnpm build`, outputs `dist`, rewrites all paths to `/index.html`; set `VITE_*` vars in Vercel project env. Supabase migrations/functions deploy separately (`supabase db push`, `supabase functions deploy api jamendo study-files`).
- `wryxosSystem.test.ts` intentionally logs `[Lifecycle] boot hook failed` — expected, green.
- The shell is Git Bash on Windows: use POSIX commands and forward-slash paths.
