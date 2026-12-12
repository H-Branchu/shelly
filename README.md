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

- API: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/delete-account`.
- **Backend:** add `user: CurrentUser` (from `shelly_backend.auth`) to any route that needs a logged-in user, and only ever read/write data for `user.id` (or that user's crew) - never trust a `user_id` from the request. If your feature stores per-user data, delete it in `delete_account`.
- **Frontend:** `useAuth()` (from `src/auth/AuthContext.tsx`) gives you `user`, `online`, `login`, `logout`, ... anywhere in the app. Store anything cached on the device under the `shelly.` key prefix so logout wipes it.
- **Offline:** the session is cached on the device, so the app opens with no signal. Only a real `401` from the server logs you out. Features that must work without an account (call for help, map) go outside `<AuthGate>` in `src/main.tsx`.
- Sessions last 30 days; logging in on several devices is allowed, and logout only ends that device's session.
- Failed logins are rate limited per username (10 per 5 min), sign-ups per IP (30 per 10 min).
- UI is in English and Romanian (`src/auth/i18n.ts`).

## Notifications
The server queues a notification for one user with
`send_notification_to_client(session, username, title, body)` (from
`backend/src/shelly_backend/notifications.py`) — for example from a scheduled
job. The app polls `GET /api/notifications/{username}/pending` every 5 seconds
and the backend marks each notification delivered exactly once.

- API: `POST /api/notifications` (for testing) and `GET /api/notifications/{username}/pending`.
- Both routes require the login token and only accept the logged-in user's own
  username, so one user cannot spoof or drain another user's notifications.
  Server-side jobs use the Python function directly and can target any user.
- On mobile/desktop the Tauri notification plugin shows a system notification;
  in the browser it falls back to the Web Notification API (permission is asked
  on the "Send Notification" click).

### Demo mode (for the pitch)
One-tap login for seeded demo accounts, so nobody types a password on stage. **Off by default.**

```sh
SHELLY_DEMO=1 bun run backend        # seeds demo_shelly, demo_ana, demo_ioana, demo_radu, demo_vlad
VITE_DEMO_LOGIN=1 bun run dev        # shows the demo buttons on the login page
```
Demo accounts have random passwords: they can only be used through demo login, and demo login only works for them.

## Crews
A crew is a group of friends who look after one shared Shelly (`src/crew/`, `backend/src/shelly_backend/crews.py`).

- **Invites:** one person starts a crew and becomes its owner. Friends join with the crew's invite code (like `K7PQ-M3XA`, valid 7 days), by scanning the QR code on the "My crew" page, or by opening the invite link `/?join=CODE`. The link survives logging in / signing up. The QR is generated on the device, so it works offline.
- Set `VITE_PUBLIC_URL` to the deployed web app's address so links/QR codes from the desktop/phone app point there; without it the native app's QR holds just the code.
- **Max 8 people, one crew per person.** Both are enforced by the database (unique user, unique seat per crew), so double taps and two people racing for the last spot can't break them. To join another crew you leave yours first.
- **Everyone** can share the invite. **Only the owner** can rename the crew, make a new code (the old one stops working), remove members, and disband the crew.
- If the owner leaves, the longest-standing member becomes owner; when the last person leaves, the crew is deleted. Deleting your account takes you out of your crew.
- **Authorization:** no route takes a crew id. The server always uses the caller's own crew from their login token, so nobody can see or change a crew they're not in. The crew page only shares names and roles.
- API: `GET /api/crew` (your crew or `null`), `POST /api/crew`, `PATCH /api/crew` (rename), `POST /api/crew/join`, `POST /api/crew/invite`, `POST /api/crew/leave`, `POST /api/crew/disband`, `DELETE /api/crew/members/{id}`.
- **Frontend:** `useCrew()` (from `src/crew/CrewContext.tsx`) gives you `crew` anywhere after login. It's cached for offline use (with a "last updated" time) and refreshes every 30s, every 10s on the crew page, and when the app comes back to the front.
- **Shared avatar (for #3):** store the avatar on the crew (`crew_id`), not on users, and let the server apply updates (e.g. `UPDATE ... SET hydration = hydration + 1`) so two members' events at the same time never overwrite each other. New members see the crew's current avatar; someone leaving doesn't reset it.
- **Demo mode** seeds the crew "Plaja Squad 🌊" (Shelly Demo, Ana, Ioana, Radu). Vlad has no crew, so you can show him scanning the QR and joining live.
