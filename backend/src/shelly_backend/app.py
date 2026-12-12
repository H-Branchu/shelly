from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

import os
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, col, select

from .alerts import router as alerts_router
from .auth import demo_enabled, router as auth_router, seed_demo_accounts
from .battery import router as battery_router
from .crew_avatar import router as crew_avatar_router, seed_demo_vitals
from .crews import cleanup_orphans, router as crew_router, seed_demo_crew
from .db import engine, get_session, init_db
from .god import router as god_router
from .locations import router as locations_router, seed_demo_locations
from .models import Greeting, GreetingCreate
from .notifications import router as notifications_router
from .rewards import router as rewards_router
from .stats import router as stats_router, seed_demo_stats
from .wristband import router as wristband_router
from .wristband_sim import router as sim_router, seed_demo_wristbands

SessionDep = Annotated[Session, Depends(get_session)]


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    init_db()
    with Session(engine) as session:
        cleanup_orphans(session)  # heal rows from older builds
        if demo_enabled():
            seed_demo_accounts(session)
            seed_demo_crew(session)
            seed_demo_locations(session)
            seed_demo_stats(session)
            seed_demo_vitals(session)
            seed_demo_wristbands(session)
    yield


app = FastAPI(title="shelly-backend", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:1420",  # Vite dev server in a browser
        "http://tauri.localhost",  # Tauri webview on desktop
        "https://tauri.localhost",  # Tauri webview on Android
        "tauri://localhost",  # Tauri webview on iOS
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


api = APIRouter(prefix="/api")


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@api.post("/greetings", response_model=Greeting, status_code=201)
def create_greeting(body: GreetingCreate, session: SessionDep) -> Greeting:
    greeting = Greeting(
        name=body.name,
        message=f"Hello, {body.name}! You've been greeted from Python!",
    )
    session.add(greeting)
    session.commit()
    session.refresh(greeting)
    return greeting


@api.get("/greetings", response_model=list[Greeting])
def list_greetings(session: SessionDep, limit: int = 50) -> list[Greeting]:
    statement = select(Greeting).order_by(col(Greeting.id).desc()).limit(limit)
    return list(session.exec(statement))


api.include_router(auth_router)
api.include_router(battery_router)
api.include_router(notifications_router)
api.include_router(crew_avatar_router)  # before crew_router: /crew/avatar is its own prefix
api.include_router(crew_router)
api.include_router(locations_router)
api.include_router(stats_router)
api.include_router(alerts_router)
api.include_router(rewards_router)
api.include_router(wristband_router)
api.include_router(sim_router)  # 404 unless SHELLY_SIM=1 or SHELLY_DEMO=1
api.include_router(god_router)  # 404 unless SHELLY_GOD_KEY is set
app.include_router(api)

STATIC_DIR = Path(os.environ.get("SHELLY_STATIC_DIR", "static"))
if STATIC_DIR.is_dir():
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="frontend")
