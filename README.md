# shelly
Cool app for Beach Please.

## Stack
- **Frontend:** Tauri 2 + React + TypeScript + Vite (bun)
- **Backend:** Python + FastAPI + SQLModel on SQLite (uv), in `backend/`

## Development
Run the backend and the app in two terminals:

```sh
bun install
bun run backend      # http://127.0.0.1:8000, creates backend/shelly.db
bun run tauri dev
```

- The frontend talks to the backend through `src/api.ts` (override with `VITE_API_URL`).
- The database path can be overridden with `SHELLY_DB_PATH`.
- Backend tests: `cd backend && uv run pytest`.

## Login
Users sign up / log in with a username and password (`src/auth/`, `backend/src/shelly_backend/auth.py`).

- API: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
- Login returns a token; the app saves it in `localStorage` and `src/api.ts` sends it as `Authorization: Bearer <token>` on every request.
- Frontend: `useAuth()` (from `src/auth/AuthContext.tsx`) gives you `user`, `login`, `signup`, `logout` anywhere in the app.
- Backend: add `user: CurrentUser` (from `shelly_backend.auth`) to any route that needs a logged-in user.
