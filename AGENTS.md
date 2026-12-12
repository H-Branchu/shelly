# AGENTS.md

Guidance for AI coding agents (and humans) working on this repo.

## What shelly is

A **festival Tamagotchi** for *Beach Please!*: the mascot is a seashell named
**Shelly**, and its avatar mirrors how the user is really doing at the festival
— steps, hours without sleep, beach UV index, water bought with the cashless
wristband. Shelly gets sunburned, tired and thirsty; you keep it alive by
drinking water, resting in the shade and sticking with your crew (**the crew
shares one avatar**). AI writes Shelly's lines in Gen Z humor so it never feels
like a health campaign. Keep Shelly alive all festival → early access to next
year's tickets.

Scope facts that shape the code:

- Shelly **cannot die**, but its health must stay above a threshold; the avatar
  visibly reacts to events (too much sun → red, not enough water → dehydrated,
  crew apart > 30 min → sad).
- Hard offline requirement: call for help and the map (water, medical tents)
  must work **without internet and without signal**. Festival wifi is unreliable
  and the audience is non-technical, so offline-first and zero-friction beat
  feature completeness.
- Data sources: phone health → steps, screen usage → sleep, current location →
  UV index / weather / zone boosts, wristband → purchases.

## Stack

| Part     | Tech                                                              | Where                        |
| -------- | ------------------------------------------------------------------- | ---------------------------- |
| Frontend | Tauri 2 + React 19 + TypeScript (strict) + Vite 8, package manager **bun** | `src/`, `src-tauri/`        |
| Backend  | Python 3.14, FastAPI, SQLModel, SQLite, package manager **uv**      | `backend/`                  |
| Deploy   | Docker Compose on a self-hosted VM, GitHub Actions                   | `Dockerfile`, `compose.yaml`, `.github/workflows/deploy.yml` |

Use **bun** (install/run/test) and **uv** (`uv run`, `uv add`) — never npm,
npx, yarn, or pip directly.

## Commands

```sh
bun install                    # frontend deps
bun run backend                # FastAPI at http://127.0.0.1:8000, creates backend/shelly.db
bun run tauri dev              # desktop app (Vite dev server on port 1420, strict)
bun test                       # frontend tests (bun:test)
cd backend && uv run pytest     # backend tests
bun run build                  # tsc + vite build -> dist/
docker compose up -d --build   # production-like stack at :8000
```

Environment overrides:

- `VITE_API_URL` — backend base URL. Default: `http://127.0.0.1:8000/api` in
  dev/Tauri, `/api` when the backend serves the built frontend.
- `SHELLY_DB_PATH` — SQLite file. Default `backend/shelly.db`, `/data/shelly.db` in Docker.
- `SHELLY_DEMO=1` — backend: seed demo accounts and enable demo login.
- `SHELLY_WRISTBAND_PROVIDER` — backend: cashless provider. The only one today
  is `mock` (the default), which serves SIMULATED data labelled as such in the
  app; `/api/sim/*` answers 404 unless `SHELLY_SIM=1` or `SHELLY_DEMO=1`.
- `SHELLY_GOD_KEY` — backend: secret for the god-mode control panel at `/#/god`
  (sent as `X-God-Key`). Unset = the `/api/god/panel/*` routes are 404.
- `VITE_DEMO_LOGIN=1` — frontend: show one-tap demo login buttons (for the pitch).
- `VITE_WRAPPED_PREVIEW=1` — frontend: unlock Beach Please Wrapped before the
  festival ends (demos only; production follows `FESTIVAL_END`).
- `VITE_BEACH_PLEASE_HANDLE` — frontend: Instagram handle baked into story
  cards (default `@beachplease`).

## Repo map

- `src/api.ts` — **the only place that talks HTTP.** Fetch wrapper with bearer
  token, 15 s timeout, `ApiError` (carries `status`), `NetworkError`, and an
  automatic logout hook on a real 401. Add new endpoints here, never ad-hoc fetch.
- `src/auth/` — `AuthContext.tsx` (`useAuth()`), `AuthGate.tsx` (login wall),
  `LoginPage.tsx`, `i18n.ts` (EN/RO strings).
- `src/location.ts`, `src/useLiveLocation.ts` — geolocation: native Tauri plugin
  on mobile, `navigator.geolocation` fallback elsewhere.
- `src/notifications.ts` — polls the logged-in user's notification queue (5 s)
  and shows system notifications (Tauri plugin, Web Notification API in browsers).
- `src/stats/` — `StatsPanel.tsx` (realtime stats table, polls `GET /api/stats`)
  and `StatsConsent.tsx` (the opt-in switch; privacy by default). Both render
  inside a Panel on the Settings tab.
  `StatsAutoSync.tsx` is the silent background sync (steps, sleep estimated
  from screen-off time, water from the wristband) every 5 min once the
  permissions checklist is done; the pure logic is in `autoSync.ts`.
- `src/alerts/` — crew alert buttons (SOS, water, artist on stage, meet at our
  spot). `outbox.ts` keeps unsent alerts in localStorage with backoff, and
  `lastLocation.ts` keeps the SOS fallback fix on the phone only.
- `src/crew/crewAvatar.ts`, `src/crew/useCrewAvatar.ts` — the shared crew
  Shelly on the phone: reports own vitals, draws the crew average, cached under
  `shelly.crewAvatar`; the apart timer keeps counting offline from `apart_since`.
- `src/wristband/` — the Beach Please wristband tab. `WristbandPage.tsx` polls
  `GET /api/wristband` while it's open and caches the last answer under
  `shelly.wristband`; `poll.ts` is the backoff schedule (4 s → 1 min).
- `backend/src/shelly_backend/` — `app.py` (FastAPI app, `/api` router, CORS,
  static serving), `auth.py` (signup/login/tokens/rate limiting/demo mode),
  `db.py` (engine), `models.py` (SQLModel tables and request/response models),
  `notifications.py` (per-user notification queue, keyed by username),
  `stats.py` (realtime stats sync + consent),
  `alerts.py` (crew alerts: one notification per other crew member, rate
  limited, ids picked by the phone so retries never send twice),
  `wristband.py` (linked bands, our copy of their transactions, today's totals),
  `wristband_provider.py` (the two-method boundary a real Beach Please API will
  implement), `wristband_mock.py` (the SIMULATED API behind that boundary, never
  imported by `wristband.py`), `wristband_sim.py` (dev/demo-only simulator),
  `clock.py` (festival time: days run 08:00 to 08:00),
  `proximity.py` (crew "apart" timer from live locations: >150 m apart,
  together again <100 m, only in-festival fixes younger than 15 min count),
  `crew_avatar.py` (the crew's shared Shelly: average of members' reported
  vitals + apart timer + opted-in crew totals, state kept per crew in
  `CrewShelly`), `avatar_engine.py` (the server's copy of
  `src/shelly/avatarEngine.ts`; both are checked against
  `tests/fixtures/avatar-cases.json`, so change them together).
- `src-tauri/` — Rust shell. Capabilities: `capabilities/default.json`
  (desktop), `capabilities/mobile.json` (geolocation, android/iOS only).
  `src-tauri/plugins/steps/` is a local plugin exposing the phone's step count
  (Health Connect / HealthKit) with a 5-minute refresh; unsupported on desktop.
- `src/god/` — god mode, the demo/judging control panel (`GodPage.tsx`,
  `GodMap.tsx`), plus the silent phone side: `GodSync.tsx` polls
  `GET /api/god/sync`, `pins.ts` (values pinned by the operator, applied over the
  phone's own vitals), `purchases.ts` (simulated purchases replayed through the
  normal avatar actions). `src/clock.ts` is the festival clock: use
  `festivalNow()`/`festivalDate()` for anything about "what time is it at the
  festival" and `shiftToFestival()` to display a real timestamp; never read
  `Date.now()` for that. Backend: `god.py`. Phones must show nothing when the
  panel acts on them.
- `tests/` — frontend tests (bun:test). `backend/tests/` — pytest.

## Rules

### User data & auth (backend)

- Any route that needs a logged-in user takes `user: CurrentUser` (from
  `shelly_backend.auth`). **Never trust a `user_id` from the request body or
  query** — derive everything from the session.
- Every new per-user table must be deleted in `delete_account`
  (`backend/src/shelly_backend/auth.py`). GDPR.
- Passwords: PBKDF2-SHA256 via the helpers in `auth.py` only.
- **Changing a table needs a migration.** `create_all` only creates missing
  tables, never columns, so a new model column breaks every existing database
  (dev and production) with "no such column". After editing `models.py`, append
  a `Migration` to `MIGRATIONS` in `backend/src/shelly_backend/migrations.py`
  (next version number, idempotent, never edit a shipped one) and add a test in
  `backend/tests/test_migrations.py`. Migrations run at startup; the version
  lives in SQLite's `PRAGMA user_version`. New tables need no migration.
- Rate limiting is in-memory per process (fine for one backend on one VM):
  failed logins 10 per 5 min per username, sign-ups 30 per 10 min per IP.
- Tokens are opaque random strings stored in the DB, valid 30 days, one per
  device. There is deliberately no refresh flow: festival signal is bad, so the
  app must never log anyone out mid-festival because a refresh failed.

### Offline-first (frontend)

- The app must open and stay usable with no signal: it starts from the cached
  session, and only a real `401` from the server logs you out. Network errors
  and timeouts keep the cached session alive.
- Everything cached on the device lives in localStorage under the `shelly.`
  prefix (`STORAGE_PREFIX` in `src/api.ts`); logout wipes all of it (except
  `shelly.lang`). Don't store personal data anywhere else.
- Features that must work **without an account** (call for help, map of water
  and medical tents) render outside `<AuthGate>` in `src/main.tsx`.

### UI text

- User-facing strings exist in English **and** Romanian
  (`src/auth/i18n.ts`). Add new keys to both languages; never hardcode copy in
  components. (Bilingual copy also helps foreign and first-time festival-goers.)
- Shelly's own lines are **Gen Z humor, never a health campaign** — keep that
  tone in any copy or AI-generated content.

### Tauri / mobile

- The geolocation plugin is **mobile-only**; desktop uses the web fallback.
  `src/location.ts` already bridges both (snapshots carry
  `source: "native" | "web"`). Keep platform differences behind such modules —
  don't import Tauri plugin APIs directly in components.
- Adding a Tauri plugin: register it in `src-tauri/src/lib.rs` (guard with
  `#[cfg(mobile)]` if it's mobile-only), add its permissions to the right
  capability file, and update `src-tauri/Cargo.toml`.
- The backend CORS allowlist (`app.py`) must know every origin the frontend can
  be served from (currently `http://localhost:1420`, `http://tauri.localhost`,
  `https://tauri.localhost` for Android, `tauri://localhost`).

### TypeScript & Python style

- tsconfig is strict (`noUnusedLocals`, `noUnusedParameters`); `bun run build`
  runs `tsc`, so keep it green.
- Match the existing style: functional components + hooks, plain CSS files,
  comments that explain *why* (especially festival/GDPR/security rationale).
- Backend: SQLModel for tables and request/response models; keep route handlers
  thin; the codebase is fully type-annotated — keep it that way.

### Tests

- Frontend: `bun test`, files in `tests/*.test.ts`. Mock Tauri plugin modules
  with `mock.module` — see `tests/location.test.ts` for the pattern.
- Backend: `cd backend && uv run pytest`. Tests use in-memory SQLite via
  `dependency_overrides` — see `backend/tests/conftest.py`.
- New backend endpoints and non-trivial frontend logic get tests.

## Deploy

Pushing to `main` triggers `.github/workflows/deploy.yml` on a self-hosted
runner: it builds the Docker image (bun builds the frontend, the backend serves
the API under `/api` and the built frontend as static files) and restarts the
container, then health-checks `/api/health`. **Merging to main deploys to
production** — don't merge untested code.

Every push to `main` also runs `.github/workflows/android.yml` on the two
self-hosted `android` runners (not the `shelly` deploy runner): it builds a
signed arm64 APK and updates the `android-builds` prerelease
(`shelly-main.apk`). PRs don't build APKs. It needs the
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and
`ANDROID_KEY_PASSWORD` repository secrets, plus the `ANDROID_API_URL` variable
(see README, "Android builds"). Keep its caches in `~/.cache/shelly` and
`~/.gradle` on both runners — deleting them makes builds slow again.
