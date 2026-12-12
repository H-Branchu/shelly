# shelly

**Shelly is a festival Tamagotchi for *Beach Please!*.** Every festival has people
who forget to drink water, get sunburned, lose their friends and end up in the
medical tent. Posters don't fix that, so we made a seashell mascot you actually
want to keep happy.

Shelly reflects how you're really doing: steps from phone health data, sleep
estimated from screen-off time, UV and weather from your location, and what you
buy with your cashless wristband. Too much sun and Shelly turns red, skip water
and it looks dehydrated. **Your whole crew shares one Shelly**, so if the group is
apart for more than 30 minutes, it gets sad. It can't die, but you have to keep
its health up.

## Features

- **Live avatar** driven by real data. Lots of food makes Shelly burp; an energy
  drink or alcohol gives a 1-hour boost (wings!) followed by a 15-minute crash,
  and a third drink in two hours makes it dizzy. Pick a shell skin and dress it up.
- **Crews** of up to 8, joined by invite code, QR or link. One shared avatar, so
  looking after Shelly means looking after each other.
- **Works offline**: the festival map (water points, medical tent) and call for
  help open with no internet, no signal and no account.
- **Crew alerts**: SOS (with your location), bring me water, artist on stage,
  meet at our spot. Unsent alerts retry on their own, with an SMS fallback.
- **Daily crew goals** with small sponsor rewards (free water, food discounts).
- **Share to story** in one tap; a crew that posts all five days enters the
  raffle for next year's tickets. **Beach Please Wrapped** with your stats at
  the end.
- **Opt-in stats table** (privacy by default) and funny notifications, so it
  never feels like a health campaign.
- **English and Romanian**, for foreigners and first-timers too.

The wristband API and the sponsors are **simulated** for now (labelled as such in
the app): the real Beach Please API plugs in behind
`backend/src/shelly_backend/wristband_provider.py`.

## Stack

- **App:** Tauri 2 + React 19 + TypeScript + Vite, with **bun** (`src/`, `src-tauri/`)
- **Backend:** Python 3.14 + FastAPI + SQLModel on SQLite, with **uv** (`backend/`)
- **Deploy:** Docker Compose on a self-hosted VM via GitHub Actions; every push
  to `main` deploys and builds a signed Android APK (`android-builds` prerelease)

## Development

```sh
bun install
bun run backend        # http://127.0.0.1:8000, creates backend/shelly.db
bun run tauri dev      # the app
bun test               # frontend tests
cd backend && uv run pytest
```

Useful environment variables:

| Variable | What it does |
| --- | --- |
| `VITE_API_URL` | Backend URL (default `http://127.0.0.1:8000/api`) |
| `SHELLY_DB_PATH` | SQLite file (default `backend/shelly.db`) |
| `SHELLY_DEMO=1` + `VITE_DEMO_LOGIN=1` | Seed a demo crew and show one-tap demo logins |
| `SHELLY_GOD_KEY` | Enables god mode at `/#/god`, the judging control panel (edit vitals, move people, simulate purchases, shift the festival clock) |
| `SHELLY_FESTIVAL_START` | First festival day, `YYYY-MM-DD` |
| `VITE_WRAPPED_PREVIEW=1` | Unlock Wrapped before the festival ends |

Architecture, rules and conventions for contributors live in
[AGENTS.md](AGENTS.md). Merging to `main` deploys to production.
