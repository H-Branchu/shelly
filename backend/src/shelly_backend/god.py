"""God mode: the demo / judging control panel.

The operator (not a user) can override any user's realtime stats and vitals,
move people on the map, simulate wristband purchases and shift the festival
clock for everyone. It works in production, so it is locked behind a secret:
set SHELLY_GOD_KEY on the backend and send it as `X-God-Key`. With the variable
unset every /god/panel route is a 404, as if it did not exist.

Pins are sticky: a pinned field stays pinned until the operator clears it. The
phones pull their pins, new purchases and the clock from `GET /god/sync`, which
uses the normal user token and only ever returns the caller's own data. Nothing
is shown to the user when this happens; values just change.
"""

import hmac
import os
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlmodel import Session, col, delete, select

from .auth import CurrentUser, RateLimiter, account_deletion_hooks
from .db import get_session
from .models import (
    AckRequest,
    AvatarVitals,
    BulkRequest,
    ClockOut,
    ClockUpdate,
    CrewMember,
    GlobalClock,
    GodUserOut,
    MovePoint,
    OverrideUpdate,
    Purchase,
    PurchaseCreate,
    PurchaseOut,
    StatsConsent,
    SyncOut,
    SyncPurchase,
    User,
    UserLocation,
    UserOverride,
    UserStats,
)

SessionDep = Annotated[Session, Depends(get_session)]

# Pin columns the phone applies to its avatar vitals, and the ones the server
# mirrors into the shared tables.
PIN_FIELDS = tuple(OverrideUpdate.model_fields)

# The numbers the realtime stats carry; a pin on one of them wins over the phone.
PINNABLE_STATS = (
    "steps",
    "sleep_hours",
    "water_ml",
    "energy_drinks",
    "alcoholic_drinks",
    "alcohol_units",
    "food_items",
)
# One simulated purchase moves these tallies (a drink is about 1.4 units of alcohol).
_TALLY = {
    "water": {},
    "food": {"food_items": 1},
    "energy": {"energy_drinks": 1},
    "alcohol": {"alcoholic_drinks": 1, "alcohol_units": 1.4},
}

# Brute force against the secret is slowed down per IP, but a *correct* key is
# never refused: getting locked out of the judging panel mid-demo is a worse
# failure than a slow online guessing attempt against a long random secret.
failed_god_keys = RateLimiter(max_events=10, window_seconds=5 * 60)

panel = APIRouter(prefix="/god/panel", tags=["god"])
phone = APIRouter(prefix="/god", tags=["god"])


def god_key() -> str | None:
    return os.environ.get("SHELLY_GOD_KEY") or None


def require_god(
    request: Request, x_god_key: Annotated[str | None, Header()] = None
) -> None:
    expected = god_key()
    if expected is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")
    ip = request.client.host if request.client else "unknown"
    if x_god_key is not None and hmac.compare_digest(x_god_key.encode(), expected.encode()):
        failed_god_keys.reset(ip)
        return
    if failed_god_keys.blocked(ip):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts")
    failed_god_keys.hit(ip)
    raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong god key")


GodDep = Depends(require_god)


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


def delete_god_data(session: Session, user: User) -> None:
    """Account deletion hook (GDPR)."""
    session.exec(delete(UserOverride).where(UserOverride.user_id == user.id))  # type: ignore[arg-type]
    session.exec(delete(Purchase).where(Purchase.user_id == user.id))  # type: ignore[arg-type]


account_deletion_hooks.append(delete_god_data)


def _user_or_404(session: Session, user_id: int) -> User:
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return user


def _pins(row: UserOverride | None) -> dict[str, float | int | bool]:
    if row is None:
        return {}
    return {f: v for f in PIN_FIELDS if (v := getattr(row, f)) is not None}


# --- overrides ---------------------------------------------------------------


def _apply_override(session: Session, user_id: int, update: OverrideUpdate) -> UserOverride:
    """Pin the fields present in the update (explicit null un-pins) and mirror
    stats and position into the shared tables so every other screen agrees."""
    row = session.get(UserOverride, user_id)
    if row is None:
        row = UserOverride(user_id=user_id)
    for field in update.model_fields_set:
        setattr(row, field, getattr(update, field))
    row.version += 1
    row.updated_at = datetime.now(UTC)
    session.add(row)

    stats = session.get(UserStats, user_id) or UserStats(user_id=user_id)
    touched = False
    for field in PINNABLE_STATS:
        value = getattr(row, field)
        if field in update.model_fields_set and value is not None:
            setattr(stats, field, value)
            touched = True
    if touched:
        stats.updated_at = datetime.now(UTC)
        session.add(stats)

    if row.lat is not None and row.lon is not None and (
        "lat" in update.model_fields_set or "lon" in update.model_fields_set
    ):
        _place(session, user_id, row.lat, row.lon)
    return row


def _place(session: Session, user_id: int, lat: float, lon: float) -> None:
    loc = session.get(UserLocation, user_id)
    if loc is None:
        loc = UserLocation(user_id=user_id, lat=lat, lon=lon)
    loc.lat, loc.lon, loc.accuracy = lat, lon, 5.0
    loc.updated_at = datetime.now(UTC)  # fresh, so crew maps show the dot
    session.add(loc)


def _refresh_crews(session: Session, user_ids: list[int]) -> None:
    """Positions changed from the panel: move each affected crew's apart timer now,
    instead of waiting for a phone to upload a fix (a pinned phone's upload is ignored)."""
    from .proximity import update_proximity  # proximity imports this module

    now = datetime.now(UTC)
    crews = {
        m.crew_id for m in session.exec(select(CrewMember).where(col(CrewMember.user_id).in_(user_ids)))
    }
    for crew_id in crews:
        update_proximity(session, crew_id, now)


def pinned_stat_fields(session: Session, user_id: int) -> set[str]:
    """Stats fields the phone must not overwrite (used by POST /stats)."""
    row = session.get(UserOverride, user_id)
    return {f for f in PINNABLE_STATS if row and getattr(row, f) is not None}


def pinned_location(session: Session, user_id: int) -> bool:
    row = session.get(UserOverride, user_id)
    return bool(row and row.lat is not None and row.lon is not None)


def _clear_override(session: Session, user_id: int) -> None:
    row = session.get(UserOverride, user_id)
    if row is None:
        return
    for field in PIN_FIELDS:
        setattr(row, field, None)
    row.version += 1
    row.updated_at = datetime.now(UTC)
    session.add(row)


# --- purchases ---------------------------------------------------------------

_DEFAULT_ML = {"water": 500, "food": None, "energy": 250, "alcohol": 330}


def _add_purchase(session: Session, user_id: int, body: PurchaseCreate) -> Purchase:
    amount = body.amount_ml if body.amount_ml is not None else _DEFAULT_ML[body.kind]
    now_ms = int(datetime.now(UTC).timestamp() * 1000) + _clock(session).offset_ms
    purchase = Purchase(
        user_id=user_id,
        kind=body.kind,
        amount_ml=amount,
        festival_at_ms=now_ms - body.minutes_ago * 60_000,
    )
    session.add(purchase)
    _bump_stats(session, user_id, purchase, +1)
    return purchase


def _bump_stats(session: Session, user_id: int, p: Purchase, sign: int) -> None:
    """A purchase (or taking it back) moves the user's stats, and the pin on each
    number it moves, so a pinned value follows the purchase instead of hiding it."""
    delta: dict[str, float] = {k: v * sign for k, v in _TALLY.get(p.kind, {}).items()}
    if p.kind == "water" and p.amount_ml:
        delta["water_ml"] = p.amount_ml * sign
    if not delta:
        return
    stats = session.get(UserStats, user_id) or UserStats(user_id=user_id)
    pin = session.get(UserOverride, user_id)
    for field, change in delta.items():
        value = max(0, round(getattr(stats, field) + change, 1))
        setattr(stats, field, value if field == "alcohol_units" else int(value))
        if pin is not None and getattr(pin, field) is not None:
            setattr(pin, field, getattr(stats, field))
    stats.updated_at = datetime.now(UTC)
    session.add(stats)
    if pin is not None:
        session.add(pin)


def _purchase_out(p: Purchase, username: str) -> PurchaseOut:
    return PurchaseOut(
        id=p.id,  # type: ignore[arg-type]
        user_id=p.user_id,
        username=username,
        kind=p.kind,
        amount_ml=p.amount_ml,
        source=p.source,
        delivered=p.delivered,
        created_at=_utc(p.created_at),
    )


def _delete_purchase(session: Session, p: Purchase) -> None:
    _bump_stats(session, p.user_id, p, -1)
    session.delete(p)


def _drinks_on_record(session: Session, user_id: int) -> tuple[int | None, list[int]]:
    """When the user's energy drinks and alcohol were bought, from the purchases that still
    exist. The phone works the buff, buzz and crash out from these, so a deleted purchase
    is no longer felt."""
    energy: list[int] = []
    alcohol: list[int] = []
    for p in session.exec(
        select(Purchase)
        .where(Purchase.user_id == user_id, col(Purchase.kind).in_(("energy", "alcohol")))
        .order_by(col(Purchase.id))
    ):
        at = p.festival_at_ms
        if at is None:  # bought before this was recorded
            at = int(_utc(p.created_at).timestamp() * 1000)
        (energy if p.kind == "energy" else alcohol).append(at)
    return (max(energy) if energy else None), sorted(alcohol)[-20:]


# What a crewmate with no phone open looks like until the panel says otherwise.
_IDLE_VITALS = dict(
    uv_index=3.0, uv_exposure_minutes=0, in_shade=True, water_purchases=3, minutes_since_last_water=10, food_recent=0
)
_ALCOHOL_WINDOW_MS = 2 * 60 * 60 * 1000


def with_god_vitals(
    session: Session, user_id: int, report: AvatarVitals | None, festival_now_ms: int
) -> AvatarVitals | None:
    """A member's Shelly inputs with the panel's pins and drinks laid over them.

    The crew's shared Shelly averages everyone, so a pin that only lived on one phone
    would be diluted by the people whose phones are closed (the demo crew, mostly). Laying
    it over here makes the panel authoritative: what you set is what the crew's Shelly
    shows. Returns a copy; nothing is written. None when there is nothing to report.
    """
    pin = session.get(UserOverride, user_id)
    energy, alcohol = _drinks_on_record(session, user_id)
    if report is None and pin is None and energy is None and not alcohol:
        return None
    base = report.model_dump() if report is not None else {"user_id": user_id, **_IDLE_VITALS}
    row = AvatarVitals(**base)
    if report is not None:
        row.updated_at = report.updated_at
    if pin is not None:
        for field in (
            "uv_index",
            "uv_exposure_minutes",
            "in_shade",
            "water_purchases",
            "minutes_since_last_water",
            "sleep_hours",
            "food_recent",
        ):
            if getattr(pin, field) is not None:
                setattr(row, field, getattr(pin, field))
    # The purchases on record are the truth for drinks: a report from the phone is just
    # an echo of them, and an old echo must not keep an effect alive after the purchase
    # was deleted (the phone only re-reports a few seconds later).
    row.energy_at_ms = energy
    row.alcohol_at_ms = alcohol[-1] if alcohol else None
    row.alcohol_recent = sum(1 for at in alcohol if 0 <= festival_now_ms - at < _ALCOHOL_WINDOW_MS)
    return row


# --- clock -------------------------------------------------------------------


def _clock(session: Session) -> GlobalClock:
    return session.get(GlobalClock, 1) or GlobalClock(id=1)


# --- panel routes ------------------------------------------------------------


@panel.get("/users", response_model=list[GodUserOut], dependencies=[GodDep])
def list_users(session: SessionDep) -> list[GodUserOut]:
    users = list(session.exec(select(User).order_by(col(User.id))))
    stats = {s.user_id: s for s in session.exec(select(UserStats))}
    pins = {o.user_id: o for o in session.exec(select(UserOverride))}
    locs = {loc.user_id: loc for loc in session.exec(select(UserLocation))}
    consent = {c.user_id: c.shared for c in session.exec(select(StatsConsent))}
    out = []
    for u in users:
        s, loc = stats.get(u.id), locs.get(u.id)  # type: ignore[arg-type]
        out.append(
            GodUserOut(
                user_id=u.id,  # type: ignore[arg-type]
                username=u.username,
                display_name=u.display_name,
                is_demo=u.is_demo,
                shared=consent.get(u.id, False),  # type: ignore[arg-type]
                steps=s.steps if s else 0,
                sleep_hours=s.sleep_hours if s else 0.0,
                water_ml=s.water_ml if s else 0,
                energy_drinks=s.energy_drinks if s else 0,
                alcoholic_drinks=s.alcoholic_drinks if s else 0,
                alcohol_units=s.alcohol_units if s else 0.0,
                food_items=s.food_items if s else 0,
                pins=_pins(pins.get(u.id)),  # type: ignore[arg-type]
                lat=loc.lat if loc else None,
                lon=loc.lon if loc else None,
                location_at=_utc(loc.updated_at) if loc else None,
            )
        )
    return out


@panel.put("/users/{user_id}/override", dependencies=[GodDep])
def put_override(
    user_id: int, body: OverrideUpdate, session: SessionDep
) -> dict[str, float | int | bool]:
    _user_or_404(session, user_id)
    row = _apply_override(session, user_id, body)
    session.commit()
    if {"lat", "lon"} & body.model_fields_set:
        _refresh_crews(session, [user_id])
    return _pins(row)


@panel.delete("/users/{user_id}/override", dependencies=[GodDep])
def delete_override(user_id: int, session: SessionDep) -> dict[str, float | int | bool]:
    _user_or_404(session, user_id)
    _clear_override(session, user_id)
    session.commit()
    return {}


@panel.put("/users/{user_id}/location", dependencies=[GodDep])
def move_user(user_id: int, body: MovePoint, session: SessionDep) -> MovePoint:
    _user_or_404(session, user_id)
    _apply_override(session, user_id, OverrideUpdate(lat=body.lat, lon=body.lon))
    session.commit()
    _refresh_crews(session, [user_id])
    return body


@panel.get("/purchases", response_model=list[PurchaseOut], dependencies=[GodDep])
def list_purchases(
    session: SessionDep, user_id: int | None = None, limit: int = 100
) -> list[PurchaseOut]:
    statement = select(Purchase).order_by(col(Purchase.id).desc()).limit(min(limit, 500))
    if user_id is not None:
        statement = statement.where(Purchase.user_id == user_id)
    names = {u.id: u.username for u in session.exec(select(User))}
    return [_purchase_out(p, names.get(p.user_id, "?")) for p in session.exec(statement)]


@panel.post(
    "/users/{user_id}/purchases", response_model=PurchaseOut, status_code=201, dependencies=[GodDep]
)
def create_purchase(user_id: int, body: PurchaseCreate, session: SessionDep) -> PurchaseOut:
    user = _user_or_404(session, user_id)
    purchase = _add_purchase(session, user_id, body)
    session.commit()
    session.refresh(purchase)
    return _purchase_out(purchase, user.username)


@panel.delete("/purchases/{purchase_id}", status_code=204, dependencies=[GodDep])
def remove_purchase(purchase_id: int, session: SessionDep) -> None:
    purchase = session.get(Purchase, purchase_id)
    if purchase is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Purchase not found")
    _delete_purchase(session, purchase)
    session.commit()


@panel.post("/bulk", dependencies=[GodDep])
def bulk(body: BulkRequest, session: SessionDep) -> dict[str, int]:
    ids = [
        u.id
        for u in session.exec(select(User).where(col(User.id).in_(body.user_ids)))
        if u.id is not None
    ]
    for user_id in ids:
        if body.clear_override:
            _clear_override(session, user_id)
        if body.delete_purchases:
            for p in session.exec(select(Purchase).where(Purchase.user_id == user_id)):
                _delete_purchase(session, p)
        if body.override is not None:
            _apply_override(session, user_id, body.override)
        if body.move is not None:
            _apply_override(session, user_id, OverrideUpdate(lat=body.move.lat, lon=body.move.lon))
        for item in ([body.purchase] if body.purchase else []) + body.purchases:
            _add_purchase(session, user_id, item)
    session.commit()
    if body.move is not None or body.clear_override or (
        body.override is not None and {"lat", "lon"} & body.override.model_fields_set
    ):
        _refresh_crews(session, ids)
    return {"users": len(ids)}


@panel.get("/clock", response_model=ClockOut, dependencies=[GodDep])
def get_clock(session: SessionDep) -> ClockOut:
    c = _clock(session)
    return ClockOut(offset_ms=c.offset_ms, version=c.version)


@panel.put("/clock", response_model=ClockOut, dependencies=[GodDep])
def put_clock(body: ClockUpdate, session: SessionDep) -> ClockOut:
    if (body.offset_ms is None) == (body.set_to is None):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Send offset_ms or set_to")
    c = _clock(session)
    if body.set_to is not None:
        c.offset_ms = int((_utc(body.set_to) - datetime.now(UTC)).total_seconds() * 1000)
    else:
        c.offset_ms = body.offset_ms or 0
    c.version += 1
    c.updated_at = datetime.now(UTC)
    session.add(c)
    session.commit()
    return ClockOut(offset_ms=c.offset_ms, version=c.version)


# --- phone route ---------------------------------------------------------------


@phone.get("/sync", response_model=SyncOut)
def sync(user: CurrentUser, session: SessionDep) -> SyncOut:
    """What this phone must adopt: clock, pins, and purchases it has not played yet."""
    if pinned_location(session, user.id):  # type: ignore[arg-type]
        # Keep a pinned dot "live": crew reads drop positions older than an hour.
        loc = session.get(UserLocation, user.id)
        # Phones sync every second now; a write each time would be pointless (the limit is an hour).
        if loc is not None and (datetime.now(UTC) - _utc(loc.updated_at)).total_seconds() > 30:
            loc.updated_at = datetime.now(UTC)
            session.add(loc)
            session.commit()
    pending = session.exec(
        select(Purchase)
        .where(Purchase.user_id == user.id, Purchase.delivered == False)  # noqa: E712
        .order_by(col(Purchase.id))
    )
    energy, alcohol = _drinks_on_record(session, user.id)  # type: ignore[arg-type]
    return SyncOut(
        clock_offset_ms=_clock(session).offset_ms,
        pins=_pins(session.get(UserOverride, user.id)),  # type: ignore[arg-type]
        purchases=[SyncPurchase(id=p.id, kind=p.kind) for p in pending],  # type: ignore[arg-type]
        energy_at_ms=energy,
        alcohol_at_ms=alcohol,
    )


@phone.post("/sync/ack", status_code=204)
def ack(body: AckRequest, user: CurrentUser, session: SessionDep) -> None:
    for p in session.exec(
        select(Purchase).where(Purchase.user_id == user.id, col(Purchase.id).in_(body.ids))
    ):
        p.delivered = True
        session.add(p)
    session.commit()


router = APIRouter()
router.include_router(panel)
router.include_router(phone)
