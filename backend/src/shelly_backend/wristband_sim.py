"""Simulator controls for development and the live demo. SIMULATED DATA ONLY.

Only switched on with SHELLY_SIM=1 or SHELLY_DEMO=1; otherwise every route here
answers 404, as if it didn't exist. With the real Beach Please API there would
be nothing to simulate.

What you can do (all on YOUR band, or your crew's for scenarios):
- buy something, optionally backdated or arriving late (a terminal without signal)
- refund a purchase
- run a scripted scenario: hot afternoon, crew dinner, night out, water round
  (hot afternoon and night out move festival time 4 hours forward)
- reset your band or your crew's bands
- speed up festival time (e.g. 1 real minute = 1 festival hour) or skip ahead
- make the fake API go down, slow, or messy (repeats + out of order)
- get a fresh test wristband
"""

import os
import random
import secrets
from datetime import timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import Field
from sqlmodel import Session, SQLModel, col, delete, select

from . import clock, wristband_mock as mock
from .auth import CurrentUser, demo_enabled
from .crews import _members, _membership
from .db import get_session
from .models import SyncedTransaction, User, Wristband, WristbandOut
from .wristband import CODE_ALPHABET, CODE_LENGTH, _band_out, link_band, my_band, sync
from .wristband_catalog import PRODUCTS, STANDS_BY_NAME, Product

SessionDep = Annotated[Session, Depends(get_session)]


def sim_enabled() -> bool:
    return os.environ.get("SHELLY_SIM") == "1" or demo_enabled()


def require_sim() -> None:
    if not sim_enabled():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")


router = APIRouter(prefix="/sim", tags=["simulator"], dependencies=[Depends(require_sim)])


class SimPurchase(SQLModel):
    product_id: str = Field(max_length=40)
    quantity: int = Field(default=1, ge=1, le=20)
    stand: str | None = Field(default=None, max_length=40)
    minutes_ago: int = Field(default=0, ge=0, le=24 * 60)  # tapped earlier...
    delay_minutes: int = Field(default=0, ge=0, le=12 * 60)  # ...or arriving later


class SimRefund(SQLModel):
    transaction_id: str = Field(max_length=40)


class SimScenario(SQLModel):
    name: Literal["hot_afternoon", "crew_dinner", "night_out", "water_round"]


class SimReset(SQLModel):
    scope: Literal["me", "crew"] = "me"


class SimClock(SQLModel):
    scale: float | None = Field(default=None, ge=1, le=3600)  # 60 = 1 real minute is 1 festival hour
    skip_hours: float | None = Field(default=None, gt=0, le=24)
    reset: bool = False


class SimProvider(SQLModel):
    mode: Literal["up", "down", "slow"] = "up"
    messy: bool | None = None


class SimStatus(SQLModel):
    enabled: bool
    provider_mode: str
    messy: bool
    festival_now: str
    festival_day_started_at: str
    time_scale: float


def _status() -> SimStatus:
    mode, messy = mock.mode()
    now = clock.now()
    return SimStatus(
        enabled=True,
        provider_mode=mode,
        messy=messy,
        festival_now=now.isoformat(),
        festival_day_started_at=clock.festival_day_start(now).isoformat(),
        time_scale=clock.scale(),
    )


def _crew_bands(session: Session, user: User) -> list[Wristband]:
    membership = _membership(session, user)
    if membership is None:
        band = my_band(session, user)
        return [band] if band else []
    ids = [m.user_id for m in _members(session, membership.crew_id)]
    return list(session.exec(select(Wristband).where(col(Wristband.user_id).in_(ids))))


def _require_band(session: Session, user: User) -> Wristband:
    band = my_band(session, user)
    if band is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Link a wristband first")
    return band


def _resync(session: Session, band: Wristband) -> WristbandOut:
    provider = mock.MockProvider(session)
    band.last_synced_at = None  # show the result right away, not after the sync interval
    sync(session, provider, band)
    return _band_out(session, band, simulated=True)


def _p(product_id: str) -> Product:
    return PRODUCTS[product_id]


# --- routes --------------------------------------------------------------------


@router.get("/status", response_model=SimStatus)
def status_(user: CurrentUser) -> SimStatus:
    return _status()


@router.post("/new-wristband", response_model=WristbandOut)
def new_wristband(user: CurrentUser, session: SessionDep) -> WristbandOut:
    """No wristband? The fake festival hands you a fresh one, linked to you."""
    while True:
        raw = "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))
        code = f"BP-{raw[:4]}-{raw[4:]}"
        if not session.exec(select(Wristband).where(Wristband.code == code)).first():
            break
    band = link_band(session, user, code)
    return _resync(session, band)


@router.post("/purchase", response_model=WristbandOut)
def purchase(body: SimPurchase, user: CurrentUser, session: SessionDep) -> WristbandOut:
    band = _require_band(session, user)
    product = PRODUCTS.get(body.product_id)
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such product")
    stand = STANDS_BY_NAME.get(body.stand) if body.stand else None
    mock.record_purchase(
        session,
        band.code,
        [(product, body.quantity)],
        stand=stand,
        at=clock.now() - timedelta(minutes=body.minutes_ago),
        delay=timedelta(minutes=body.delay_minutes),
    )
    session.commit()
    return _resync(session, band)


@router.post("/refund", response_model=WristbandOut)
def refund(body: SimRefund, user: CurrentUser, session: SessionDep) -> WristbandOut:
    band = _require_band(session, user)
    if mock.refund(session, band.code, body.transaction_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No purchase of yours to refund with that id")
    session.commit()
    return _resync(session, band)


@router.post("/scenario", response_model=SimStatus)
def scenario(body: SimScenario, user: CurrentUser, session: SessionDep) -> SimStatus:
    """Scripted stories for the demo, played on your crew's bands."""
    bands = _crew_bands(session, user)
    if not bands:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Link a wristband first")
    me = my_band(session, user) or bands[0]
    n = len(bands)
    rng = random.Random(f"{body.name}-{n}")  # same story every time
    if body.name in ("hot_afternoon", "night_out"):
        # Stories about time passing: move the festival clock 4 hours on and fill
        # those hours with the story's purchases (so nothing bought earlier hides it).
        clock.skip(4)
    now = clock.now()
    ago = lambda minutes: now - timedelta(minutes=minutes)  # noqa: E731

    match body.name:
        case "hot_afternoon":  # 4 hours in the sun: energy drink, ice cream, a beer, no water
            for b in bands:
                mock.record_purchase(session, b.code, [(_p("energy"), 1)], at=ago(rng.randint(200, 230)))
                mock.record_purchase(session, b.code, [(_p("icecream"), 1)], at=ago(rng.randint(120, 170)))
                mock.record_purchase(session, b.code, [(_p("beer"), 1)], at=ago(rng.randint(30, 90)))
        case "crew_dinner":  # you buy dinner and lemonades for everyone
            mock.record_purchase(session, me.code, [(_p("burger"), n), (_p("lemonade"), n)])
        case "night_out":  # 4 hours of beers, shots and cocktails, no water, speeding up at the end
            for b in bands:
                for minutes in (230, 190, 150, 100, 60, 40, 25, 10):
                    drink = rng.choice(["beer", "beer", "shot", "cocktail"])
                    mock.record_purchase(session, b.code, [(_p(drink), 1)], at=ago(minutes))
        case "water_round":  # you buy a water for everyone
            mock.record_purchase(session, me.code, [(_p("water"), n)])
    session.commit()
    for b in bands:
        _resync(session, b)
    return _status()


@router.post("/reset", response_model=SimStatus)
def reset(body: SimReset, user: CurrentUser, session: SessionDep) -> SimStatus:
    """Wipe purchases (at the fake festival and our copy) for your band or your crew's."""
    bands = _crew_bands(session, user) if body.scope == "crew" else [_require_band(session, user)]
    codes = [b.code for b in bands]
    mock.wipe(session, codes)
    for b in bands:
        session.exec(delete(SyncedTransaction).where(col(SyncedTransaction.wristband_code) == b.code))  # type: ignore[call-overload]
        session.add(b)
    session.commit()
    return _status()


@router.post("/clock", response_model=SimStatus)
def set_clock(body: SimClock, user: CurrentUser) -> SimStatus:
    if body.reset:
        clock.reset()
    if body.scale is not None:
        clock.set_scale(body.scale)
    if body.skip_hours is not None:
        clock.skip(body.skip_hours)
    return _status()


@router.post("/provider", response_model=SimStatus)
def set_provider(body: SimProvider, user: CurrentUser) -> SimStatus:
    mock.set_mode(body.mode, body.messy)
    return _status()


# --- demo seed -----------------------------------------------------------------

# Who drinks what in the demo crew, so the data tells a story. (product, how many)
DEMO_HABITS: dict[str, list[tuple[str, int]]] = {
    "demo_shelly": [("water", 3), ("beer", 2), ("burger", 1), ("coffee", 1), ("fries", 1)],
    "demo_ana": [("water", 5), ("sparkling", 1), ("pizza", 1), ("icecream", 1), ("lemonade", 1)],
    "demo_ioana": [("coffee", 2), ("energy", 1), ("langos", 1), ("shaorma", 1), ("water", 1), ("wine", 1)],
    "demo_radu": [("beer", 4), ("shot", 2), ("shaorma", 1), ("water", 1), ("corn", 1)],
}
DEMO_SEED = 2026


def seed_demo_wristbands(session: Session, seed: int = DEMO_SEED) -> None:
    """Demo crew gets bands with ~6 hours of purchases. Fixed seed: same story every run.

    Vlad has no band, so he can link one live on stage.
    """
    now = clock.now()
    for username, habits in DEMO_HABITS.items():
        user = session.exec(select(User).where(User.username == username)).first()
        if user is None or my_band(session, user):
            continue
        rng = random.Random(f"{seed}-{username}")
        raw = "".join(rng.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))
        code = f"BP-{raw[:4]}-{raw[4:]}"
        if session.exec(select(Wristband).where(Wristband.code == code)).first():
            continue
        start = max(clock.festival_day_start(now), now - timedelta(hours=7))
        band = Wristband(code=code, user_id=user.id, linked_at=start)  # type: ignore[arg-type]
        session.add(band)
        mock.record_top_up(session, code, 300_00, at=start + timedelta(minutes=5))
        span = max(int((now - start).total_seconds() // 60) - 10, 30)
        taps = [pid for pid, count in habits for _ in range(count)]
        rng.shuffle(taps)
        minutes = sorted(rng.sample(range(10, 10 + span), len(taps)))
        for pid, m in zip(taps, minutes, strict=True):
            at = min(start + timedelta(minutes=m), now)
            mock.record_purchase(session, code, [(_p(pid), 1)], at=at)
    session.commit()
