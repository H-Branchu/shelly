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
