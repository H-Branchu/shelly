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

## Realtime stats
Every client syncs its personal stats (steps, sleep, water) to the server; the festival sees a table of everyone who opted in (`src/stats/StatsPanel.tsx`, `src/stats/StatsConsent.tsx`, `backend/src/shelly_backend/stats.py`).

- API: `POST /api/stats` (sync your stats), `GET /api/stats/me`, `GET /api/stats` (the table, most steps first), `GET`/`POST /api/stats/consent`.
- **Privacy by default:** a user's stats are invisible to everyone else until they flip the consent switch in Settings.
- Clients send only the fields they have; the server upserts one row per user and never trusts a `user_id` from the request.
- Stats and consent are deleted with the account (`delete_stats_data` account-deletion hook).
- `SHELLY_DEMO=1` seeds demo stats too, so the table is alive on stage.

### Demo mode (for the pitch)
One-tap login for seeded demo accounts, so nobody types a password on stage. **Off by default.**

```sh
SHELLY_DEMO=1 bun run backend        # seeds demo_shelly, demo_ana, demo_ioana, demo_radu, demo_vlad
VITE_DEMO_LOGIN=1 bun run dev        # shows the demo buttons on the login page
```
Demo accounts have random passwords: they can only be used through demo login, and demo login only works for them.

## God mode (demo / judging control panel)
A standalone page at `/#/god` (or `/?god=1`) where the operator controls the whole festival during judging. It has no user account: it is locked by a secret key, so it is safe to leave deployed.

- **Enable it:** set `SHELLY_GOD_KEY` on the backend (a long random string; in production it is the `SHELLY_GOD_KEY` GitHub secret, passed through `compose.yaml`). Unset, every `/api/god/panel/*` route is a 404. The page asks for the key and keeps it in `sessionStorage` only; the server compares it in constant time and rate-limits wrong keys per IP; a correct key is never locked out, so a typo cannot interrupt a demo. Still use a long random key, and unset the secret and redeploy after judging.
- **Users table and map:** every user, with steps, sleep and water editable in place; select any subset (or all) and apply to the selection. Drag a dot on the map to move a user (drag a selected dot to move the whole selection, or click the map to send the selection there).
- **Pins:** vitals (UV, sun minutes, shade, waters, minutes since water, food, crew apart) and stats can be *pinned*. A pin stays until you clear it; the phone's own values for that field are ignored in the meantime (including its GPS if you moved it).
- **Purchases:** simulate water, food, energy and drink buys per user or in bulk. The phone plays them like a real wristband purchase (avatar reaction, `water_ml` updates). Deleting a water purchase takes its millilitres back.
- **Festival clock:** one offset for everyone ("+1h", "set to…", back to real time). It drives avatar decay and drink timers, the time-of-day backdrop, the Wrapped unlock and the clock labels. Server timestamps stay in real time, so "last seen" freshness is unaffected.
- **Invisible to users:** phones pull their pins, purchases and the clock silently from `GET /api/god/sync` every 5 s (normal user token, only the caller's own data). Nothing in the UI says anything changed.
- Pins, purchases and the clock offset are deleted with the account (`delete_god_data` hook).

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

## Android builds

Every push to `main` builds an arm64 APK in `.github/workflows/android.yml`
and replaces `shelly-main.apk` on the rolling `android-builds` prerelease.
`versionCode` only grows, so the new APK installs over the old one without
uninstalling. Pull requests do not build APKs.

- Builds run on two dedicated self-hosted `android` runners, so APK builds
  never occupy the `shelly` runner that deploys production. Toolchains use the
  runners' persistent tool cache, Rust compiles into
  `~/.cache/shelly/cargo-target`, Gradle caches into `~/.gradle` (build cache
  enabled), and bun reuses its install cache, so a warm build only recompiles
  what changed. The SDK lives in `~/.cache/shelly/android-sdk`.
- The APK talks to `https://shelly.bylazar.com/api` (override with the
  `ANDROID_API_URL` repository variable; `ANDROID_PUBLIC_URL` sets the invite
  QR links). It is built with `tauri android build --apk --target aarch64`,
  so it only runs on arm64 phones.
- Signing uses the `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` repository secrets. Keep that
  keystore: a different key means phones have to uninstall the old app before
  installing a new build.
- The system status bar is hidden (Shelly shows its own clock and battery).
  `src-tauri/gen/` is regenerated, so the committed
  `src-tauri/android/MainActivity.kt` is copied over the generated one in CI.
  After a local `bun run tauri android init`, copy it to
  `src-tauri/gen/android/app/src/main/java/com/bylazar/shelly/MainActivity.kt`.
- Rebuild `main` by hand from the Actions tab (`android` → Run workflow).

## Android screen activity

Shelly includes an Android-only Tauri plugin for screen activity. Android 9 (API 28) or newer is required. It reads Android's screen interactive/non-interactive transitions, **not** app names or identifiers, and processes them locally. It does not upload or persist the data. Android's Usage Access is special access: call `openPhoneActivityAccessSettings()` only after the user chooses to grant it, then call `checkPhoneActivityAccess()` again after returning. Opening Settings does not mean access was granted. A denial can be reversed in system Settings.

Import the helpers from `src/phoneActivity.ts`:

```ts
import { checkPhoneActivityAccess, queryPhoneActivity } from "./phoneActivity";

const access = await checkPhoneActivityAccess();
if (access.status === "granted") {
  const result = await queryPhoneActivity(startMs, endMs);
  // Use result.intervals only when status is "available" or "partial".
}
```

Windows use Unix epoch milliseconds, must end no later than now, and may span up to seven days. Results partition the window into `interactive`, `non_interactive`, and `unknown` intervals; totals are milliseconds. Only intervals bounded by two opposite screen transitions are classified. Unbounded edges, duplicate transitions and shutdown/startup gaps remain unknown. `partial` means some of the window is unknown; `history_unavailable` means there was no usable bounded interval (including when Android has purged history or the profile is locked). `permission_denied`, `unsupported` and `unavailable` are distinct from zero screen activity. Android retains events for only a limited time and device vendors may omit events, so even a classified interval is best-effort, not a guarantee of complete coverage. Android 9 lacks reboot events, so only transitions since the current boot are considered; clock changes can also affect timestamps. No app-specific data is read.

**Screen inactivity is only a rough proxy for sleep:** a screen can be off while someone is awake, or on while they sleep. It is not a medical measurement. The plugin supplies intervals; it does not calculate a sleep duration or make medical claims. A physical Android test should verify granting and revoking Usage Access, querying an overnight window with known screen transitions, missing history, and behavior across a reboot. Android setup and builds require the Tauri Android prerequisites and `bun run tauri android init` for a fresh checkout.

## Crew alerts

Four buttons on Home and at the top of My crew notify everyone else in your crew. They're one-way: no replies.
- 🆘 **SOS** (hold for 1.5 s so it can't go off by accident; afterwards it offers "Call 112")
- 💧 **Bring me water**
- 🎤 **Artist on stage!**
- 📍 **Meet at our spot**

Only SOS attaches your location (a maps link). It tries a fresh GPS fix for 4 s; if that fails (dense crowd, weak phone), it sends your **last known location**, labelled with how old it is. While the app is open it quietly keeps that up to date every 5 minutes, only if location is already allowed (no prompts). The last known location stays on the phone (logout wipes it). The server stores it only in the queued notification each crew member receives, never on the alert row itself. The other buttons don't use location at all. You need an account and a crew: an SOS goes to the people who can come and help you.

**Delivery:** `POST /api/alerts` puts a notification in each crew member's queue (the same queue `notifications.py` uses). Phones pick it up within 5 s. Messages are in English and Romanian, since recipients may use either.

**No signal:** alerts wait on the phone (`src/alerts/outbox.ts`, localStorage) and retry by themselves after 2 s, 4 s, 8 s… up to every 30 s, and right away when the phone comes back online. The phone picks each alert's id, so a retry is never delivered twice.
- An alert that arrives late says how late.
- One that's no longer useful is dropped: "artist on stage" after 20 min, water and "meet at our spot" after 30 min, SOS after 2 h.
- While an alert is stuck, the app offers to send it as an SMS instead (you pick who gets it; we don't store phone numbers).

**Limits:** tapping the same button again within 30 s doesn't notify anyone twice, and you can send at most 20 alerts per 10 minutes. Deleting your account deletes your alerts.

**Later:** delivery over Bluetooth between nearby phones, for when there's no signal at all. That only changes the phone side; the buttons and the server stay the same.

## Beach Please wristband (SIMULATED API)
At Beach Please you pay for everything with your wristband, so its purchases are the only way to know what the crew drinks and eats. This part only delivers that data; what it does to the avatar is a separate task. We don't have the festival's real API, so everything below runs on **simulated data** (issue #11). Every response says `"simulated": true`, and the app shows a "SIMULATED DATA" label.

**Swapping in the real API.** The app only talks to a `WristbandProvider` (`backend/src/shelly_backend/wristband_provider.py`). It has two methods: `wristband_exists(id)` and `get_transactions(id, since)`. The fake one is in `wristband_mock.py`, and the app never imports it (a test checks this). A real `BeachPleaseProvider` would implement the same two methods and be picked with `SHELLY_WRISTBAND_PROVIDER`.

**Data model.**
- A transaction has an `id`, `wristband_id`, `timestamp` (UTC), `type` (purchase / refund / top-up), `vendor`, `zone`, `items[]`, `total`, `currency` (RON) and `refund_of`.
- An item has `product_id`, `name`, `category`, `quantity`, `unit_price`, `volume_ml` and `alcohol_units`.
- The catalog (`wristband_catalog.py`) has 23 festival products with EN/RO names and RON prices. Categories come from the catalog: water, soft_drink, energy_drink (coffee too), alcohol, food, merch, other.
- There are no balances or card data anywhere.

**Messy data, handled.**
- **Duplicates:** our copy (`SyncedTransaction`) is keyed by the provider's id, so a repeated delivery is stored once.
- **Late or out-of-order deliveries:** the totals are recalculated from all of the day's purchases, sorted by when they happened, so a late one just corrects it.
- **Refunds:** a refund takes its purchase out, even if the refund arrives first.
- **Provider down or slow (2 s timeout):** we answer from our copy with `stale: true`, and retry after 5 s, 10 s, 20 s… up to 5 minutes.
- **Our server unreachable:** the app keeps its cached copy and polls less often (4 s → 1 min).

**Festival day** runs 08:00 to 08:00 Romanian time, so stats don't reset at midnight mid-party.

**Totals.** `GET /api/wristband/me` (you) and `GET /api/wristband/crew-totals` (your crew, added up) return today's numbers, with refunds taken out and repeats counted once:
- water ml and soft drinks ml
- energy drinks (coffee included)
- alcoholic drinks and alcohol units
- food and merch items
- purchases and refunds
- the time of the last water, food, alcohol and energy drink

Turning these into avatar effects is up to the avatar task.

**Privacy.** You can only read your own band (`GET /api/wristband/{code}/transactions` answers 403 otherwise). Your crew sees only the crew's totals (`GET /api/wristband/crew-totals`), never anyone's purchases or per-person numbers. Deleting your account deletes the link and our copy of your purchases.

**API:** `GET /api/wristband/catalog`, `GET /api/wristband`, `POST /api/wristband/link`, `DELETE /api/wristband`, `GET /api/wristband/me`, `GET /api/wristband/crew-totals`, `GET /api/wristband/{code}/transactions`.

**Simulator (dev & demo only).** `/api/sim/*` answers 404 unless `SHELLY_SIM=1` or `SHELLY_DEMO=1`. It's on the Wristband tab too. It can:
- buy something, optionally backdated or arriving late
- refund a purchase
- run a scenario: ☀️ hot afternoon (+4 h), 🍔 crew dinner, 🌙 night out (+4 h), 💧 water round
- reset your band or your crew's
- speed up time (1 real minute = 1 festival hour) or skip an hour
- make the fake API go down, slow or messy (repeats + shuffles)
- hand you a test wristband

Demo mode seeds the demo crew's bands with a fixed random seed, so every run tells the same story. Vlad has no band, so he can link one live.

**Delivery:** the app polls every 4 s while the Wristband tab is open (simple and sturdy on bad signal). The simulator syncs right away, so a purchase shows on the buyer's phone at once and on teammates' phones within ~4 s.

## Daily goals & sponsor rewards

Each festival day the crew has a goal: keep Shelly's health, averaged over the day, at or above a percentage. Make it and everyone in the crew gets a small reward for that day. The card is on **My crew**, and a 🎯 chip on Home shows today's average against the goal.

| Day | Goal | Reward |
| --- | --- | --- |
| 1 | 50% | Free water for everyone in the crew |
| 2 | 65% | 15% off fast food (Kola-Pop) |
| 3 | 70% | 20% off at Ridr |
| 4, 5 | 75% | 30% off fast food (Kola-Pop) |

- While the app is open, the phone reports Shelly's health every few minutes (`POST /api/rewards/health`). The day's result is each member's average, then the average across the crew, so nobody counts more for leaving the app open.
- A festival day runs 08:00 to 08:00 Romanian time and is decided once it's over. A day with under 15 minutes of readings from the whole crew is missed.
- Codes go to everyone who was in the crew when the day ended, even if they didn't open the app. They stay after leaving the crew.
- Sponsors are the team's made-up ones in `public/sponsors/`, and every code starts with `DEMO-`: none of it is a real offer.
- **Story streak:** if everyone in the crew shares Shelly's status to their story on all five days, the crew is entered in the giveaway for next year's tickets. We can't see Instagram, so a day counts when the share sheet opened with the story from Shelly.
- Set the festival's first day with `SHELLY_FESTIVAL_START=YYYY-MM-DD` (the default, 2027-07-07, is a placeholder).
- Demo mode (`SHELLY_DEMO=1`) shows a day switcher on the card instead of real dates. **Before** starts the demo over (clears every reading, code and story).
