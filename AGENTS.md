# AGENTS.md

Guidance for AI coding agents (and humans) working on this repo.

## What shelly is

**shelly** is the companion app for the *Beach Please* festival: accounts, live
location, and festival-day features, running on desktop and mobile (Android/iOS)
via Tauri 2 and talking to a small FastAPI server. Festival wifi is unreliable
and the audience is non-technical, so **offline-first and zero-friction beat
feature completeness**.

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
- `VITE_DEMO_LOGIN=1` — frontend: show one-tap demo login buttons (for the pitch).

## Repo map

- `src/api.ts` — **the only place that talks HTTP.** Fetch wrapper with bearer
  token, 15 s timeout, `ApiError` (carries `status`), `NetworkError`, and an
  automatic logout hook on a real 401. Add new endpoints here, never ad-hoc fetch.
- `src/auth/` — `AuthContext.tsx` (`useAuth()`), `AuthGate.tsx` (login wall),
  `LoginPage.tsx`, `i18n.ts` (EN/RO strings).
- `src/location.ts`, `src/useLiveLocation.ts` — geolocation: native Tauri plugin
  on mobile, `navigator.geolocation` fallback elsewhere.
- `backend/src/shelly_backend/` — `app.py` (FastAPI app, `/api` router, CORS,
  static serving), `auth.py` (signup/login/tokens/rate limiting/demo mode),
  `db.py` (engine), `models.py` (SQLModel tables and request/response models).
- `src-tauri/` — Rust shell. Capabilities: `capabilities/default.json`
  (desktop), `capabilities/mobile.json` (geolocation, android/iOS only).
- `tests/` — frontend tests (bun:test). `backend/tests/` — pytest.

## Rules

### User data & auth (backend)

- Any route that needs a logged-in user takes `user: CurrentUser` (from
  `shelly_backend.auth`). **Never trust a `user_id` from the request body or
  query** — derive everything from the session.
- Every new per-user table must be deleted in `delete_account`
  (`backend/src/shelly_backend/auth.py`). GDPR.
- Passwords: PBKDF2-SHA256 via the helpers in `auth.py` only.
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
  components.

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
  `tauri://localhost`).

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
it under `/api` plus static files) and restarts the container, then health-checks
`/api/health`. **Merging to main deploys to production** — don't merge untested
code.