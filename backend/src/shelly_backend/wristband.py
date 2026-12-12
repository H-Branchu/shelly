"""Beach Please wristbands, our app's side.

At Beach Please you pay for everything with your wristband, so its purchases are
the only way to know what the crew drinks and eats. This module turns them into
plain totals; what they mean for the avatar is up to the avatar's code.

This module only talks to a `WristbandProvider` (`wristband_provider.py`), today
the simulated one. It never imports the mock.

How data flows:
1. You link your band (the code printed on it, BP-XXXX-XXXX).
2. When the app asks, we fetch the band's transactions from the provider and
   keep our own copy (`SyncedTransaction`), keyed by the provider's id, so a
   transaction delivered twice is stored once.
3. Totals are recalculated from that copy each time, by when things happened
   (not when they arrived), with refunds taking their purchase out. Late or
   out-of-order deliveries therefore just correct the result.
4. If the provider is down or slow, we answer from our copy (`stale: true`) and
   back off: 5 s, 10 s, 20 s... up to 5 minutes between retries per band.

Privacy: you can only read your own band. Your crew gets totals for the whole
crew, never anyone's purchase list or per-person numbers. No balances or card data are stored anywhere.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, col, delete, select

from . import clock
from .auth import CurrentUser, RateLimiter, account_deletion_hooks
from .crews import _members, _membership
from .db import get_session
from .models import (
    ConsumptionTotals,
    ProductOut,
    SyncedTransaction,
    TransactionOut,
    TxItemOut,
    User,
    Wristband,
    WristbandLink,
    WristbandOut,
)
from .wristband_catalog import CATALOG
from .wristband_provider import ProviderUnavailable, Transaction, WristbandProvider, get_provider

SessionDep = Annotated[Session, Depends(get_session)]


def provider_dep(session: SessionDep) -> WristbandProvider:
    return get_provider(session)


ProviderDep = Annotated[WristbandProvider, Depends(provider_dep)]

router = APIRouter(prefix="/wristband", tags=["wristband"])

CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O/1/I/L, like crew codes
CODE_LENGTH = 8
RECENT = 20

MIN_SYNC_SECONDS = 3.0  # don't ask the provider more often than this per band
BACKOFF_FIRST_SECONDS = 5.0
BACKOFF_MAX_SECONDS = 300.0
# Terminals sync late, so every fetch re-reads this far back; anything older that
# arrives is still accepted by later fetches of the same window.
SYNC_LOOKBACK = timedelta(hours=30)

link_attempts = RateLimiter(max_events=10, window_seconds=10 * 60)


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)  # SQLite drops the timezone


def normalize_code(raw: str) -> str | None:
    """'bp-k7pq m3xa', 'BPK7PQM3XA' and 'K7PQ-M3XA' all mean BP-K7PQ-M3XA."""
    s = "".join(ch for ch in raw.upper() if ch.isalnum())
    if len(s) == CODE_LENGTH + 2 and s.startswith("BP"):
        s = s[2:]
    if len(s) != CODE_LENGTH or any(ch not in CODE_ALPHABET for ch in s):
        return None
    return f"BP-{s[:4]}-{s[4:]}"


def my_band(session: Session, user: User) -> Wristband | None:
    return session.exec(select(Wristband).where(Wristband.user_id == user.id)).first()


def _require_band(session: Session, user: User) -> Wristband:
    band = my_band(session, user)
    if band is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Link a wristband first")
    return band


# --- syncing -------------------------------------------------------------------


def _store(session: Session, txs: list[Transaction]) -> None:
    known = set(
        session.exec(
            select(SyncedTransaction.id).where(col(SyncedTransaction.id).in_([t.id for t in txs]))
        )
    )
    for tx in txs:
        if tx.id in known:  # repeat delivery (same fetch or an earlier one)
            continue
        known.add(tx.id)
        session.add(
            SyncedTransaction(
                id=tx.id,
                wristband_code=tx.wristband_id,
                timestamp=tx.timestamp,
                type=tx.type,
                vendor=tx.vendor,
                zone=tx.zone,
                items=[vars(item) for item in tx.items],
                total=tx.total,
                currency=tx.currency,
                refund_of=tx.refund_of,
            )
        )


def sync(session: Session, provider: WristbandProvider, band: Wristband) -> None:
    """Fetch new transactions for one band. Never raises: on failure we keep what we have."""
    real_now = datetime.now(UTC)
    if band.retry_at and _utc(band.retry_at) > real_now:
        return  # backing off
    if band.last_synced_at and (real_now - _utc(band.last_synced_at)).total_seconds() < MIN_SYNC_SECONDS:
        return
    try:
        txs = provider.get_transactions(band.code, since=clock.now() - SYNC_LOOKBACK)
    except ProviderUnavailable:
        band.sync_failures += 1
        wait = min(BACKOFF_FIRST_SECONDS * 2 ** (band.sync_failures - 1), BACKOFF_MAX_SECONDS)
        band.retry_at = real_now + timedelta(seconds=wait)
        session.add(band)
        session.commit()
        return
    _store(session, [t for t in txs if t.wristband_id == band.code])
    band.last_synced_at, band.sync_failures, band.retry_at = real_now, 0, None
    session.add(band)
    try:
        session.commit()
    except IntegrityError:  # another request stored the same transaction at the same moment
        session.rollback()


# --- turning transactions into totals -------------------------------------------


def _effective(rows: list[SyncedTransaction]) -> list[SyncedTransaction]:
    """Purchases that still count: refunded ones (and the refunds themselves) drop out."""
    refunded = {r.refund_of for r in rows if r.type == "refund" and r.refund_of}
    return [r for r in rows if r.type == "purchase" and r.id not in refunded]


def _rows(session: Session, codes: list[str], since: datetime) -> list[SyncedTransaction]:
    if not codes:
        return []
    stmt = select(SyncedTransaction).where(
        col(SyncedTransaction.wristband_code).in_(codes),
        col(SyncedTransaction.timestamp) >= since,
    )
    return list(session.exec(stmt))


def totals(session: Session, bands: list[Wristband], scope: str, simulated: bool) -> ConsumptionTotals:
    now = clock.now()
    since = clock.festival_day_start(now)
    rows = _rows(session, [b.code for b in bands], since)
    synced = [_utc(b.last_synced_at) for b in bands if b.last_synced_at]
    s = ConsumptionTotals(
        scope=scope,
        people=len(bands),
        day_started_at=since,
        as_of=now,
        simulated=simulated,
        stale=any(b.sync_failures for b in bands),
        last_synced_at=min(synced) if synced else None,
        water_ml=0,
        soft_drinks_ml=0,
        energy_drinks=0,
        alcoholic_drinks=0,
        alcohol_units=0.0,
        food_items=0,
        merch_items=0,
        purchases=0,
        refunds=sum(1 for r in rows if r.type == "refund"),
        last_water_at=None,
        last_food_at=None,
        last_alcohol_at=None,
        last_energy_drink_at=None,
    )
    for r in sorted(_effective(rows), key=lambda r: _utc(r.timestamp)):  # oldest first: last_* ends newest
        s.purchases += 1
        at = _utc(r.timestamp)
        for item in r.items:
            qty = item["quantity"]
            match item["category"]:
                case "water":
                    s.water_ml += item["volume_ml"] * qty
                    s.last_water_at = at
                case "soft_drink":
                    s.soft_drinks_ml += item["volume_ml"] * qty
                case "energy_drink":
                    s.energy_drinks += qty
                    s.last_energy_drink_at = at
                case "alcohol":
                    s.alcoholic_drinks += qty
                    s.alcohol_units += item["alcohol_units"] * qty
                    s.last_alcohol_at = at
                case "food":
                    s.food_items += qty
                    s.last_food_at = at
                case "merch":
                    s.merch_items += qty
    s.alcohol_units = round(s.alcohol_units, 1)
    return s


def _tx_out(r: SyncedTransaction, refunded: set[str]) -> TransactionOut:
    items: list[dict[str, Any]] = r.items
    return TransactionOut(
        id=r.id,
        timestamp=_utc(r.timestamp),
        type=r.type,
        vendor=r.vendor,
        zone=r.zone,
        items=[TxItemOut(**{k: i[k] for k in TxItemOut.model_fields}) for i in items],
        total=r.total,
        currency=r.currency,
        refund_of=r.refund_of,
        refunded=r.id in refunded,
    )


def _band_out(session: Session, band: Wristband, simulated: bool) -> WristbandOut:
    stmt = (
        select(SyncedTransaction)
        .where(SyncedTransaction.wristband_code == band.code)
        .order_by(col(SyncedTransaction.timestamp).desc())
        .limit(RECENT)
    )
    rows = list(session.exec(stmt))
    refunded = {r.refund_of for r in rows if r.refund_of}
    return WristbandOut(
        code=band.code,
        linked_at=_utc(band.linked_at),
        simulated=simulated,
        stale=band.sync_failures > 0,
        last_synced_at=_utc(band.last_synced_at) if band.last_synced_at else None,
        recent=[_tx_out(r, refunded) for r in rows],  # type: ignore[arg-type]
    )


def forget_band(session: Session, band: Wristband) -> None:
    """Drop the link and our copy of the band's purchases (the festival keeps its own records)."""
    session.exec(delete(SyncedTransaction).where(col(SyncedTransaction.wristband_code) == band.code))  # type: ignore[call-overload]
    session.delete(band)


def _on_account_deleted(session: Session, user: User) -> None:
    band = my_band(session, user)
    if band:
        forget_band(session, band)


account_deletion_hooks.append(_on_account_deleted)


def link_band(session: Session, user: User, code: str) -> Wristband:
    if my_band(session, user):
        raise HTTPException(status.HTTP_409_CONFLICT, "You already linked a wristband. Unlink it first.")
    if session.exec(select(Wristband).where(Wristband.code == code)).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "This wristband is linked to another account")
    band = Wristband(code=code, user_id=user.id, linked_at=clock.now())  # type: ignore[arg-type]
    session.add(band)
    try:
        session.commit()
    except IntegrityError:  # double tap / race: the database keeps it to one each
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "This wristband is already linked") from None
    session.refresh(band)
    return band


# --- routes --------------------------------------------------------------------


@router.get("/catalog", response_model=list[ProductOut])
def catalog() -> list[ProductOut]:
    return [ProductOut(**vars(p)) for p in CATALOG]


@router.get("", response_model=WristbandOut | None)
def get_wristband(user: CurrentUser, session: SessionDep, provider: ProviderDep) -> WristbandOut | None:
    band = my_band(session, user)
    if band is None:
        return None
    sync(session, provider, band)
    return _band_out(session, band, provider.simulated)


@router.post("/link", response_model=WristbandOut)
def link(body: WristbandLink, user: CurrentUser, session: SessionDep, provider: ProviderDep) -> WristbandOut:
    key = str(user.id)
    if link_attempts.blocked(key):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts. Try again later.")
    link_attempts.hit(key)
    code = normalize_code(body.code)
    if code is None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "That's not a wristband code (like BP-K7PQ-M3XA)"
        )
    try:
        exists = provider.wristband_exists(code)
    except ProviderUnavailable:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Can't reach Beach Please right now. Try again soon."
        ) from None
    if not exists:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Beach Please doesn't know this wristband")
    band = link_band(session, user, code)
    sync(session, provider, band)
    return _band_out(session, band, provider.simulated)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def unlink(user: CurrentUser, session: SessionDep) -> None:
    forget_band(session, _require_band(session, user))
    session.commit()


@router.get("/me", response_model=ConsumptionTotals)
def my_totals(user: CurrentUser, session: SessionDep, provider: ProviderDep) -> ConsumptionTotals:
    """Your own totals for today. Only you can see this."""
    band = _require_band(session, user)
    sync(session, provider, band)
    return totals(session, [band], "me", provider.simulated)


@router.get("/crew-totals", response_model=ConsumptionTotals)
def crew_totals(user: CurrentUser, session: SessionDep, provider: ProviderDep) -> ConsumptionTotals:
    """Today's totals for your whole crew added up. No purchase lists, no per-person numbers."""
    membership = _membership(session, user)
    if membership is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You're not in a crew")
    member_ids = [m.user_id for m in _members(session, membership.crew_id)]
    bands = list(session.exec(select(Wristband).where(col(Wristband.user_id).in_(member_ids))))
    for band in bands:
        sync(session, provider, band)
    return totals(session, bands, "crew", provider.simulated)


@router.get("/{code}/transactions", response_model=list[TransactionOut])
def band_transactions(code: str, user: CurrentUser, session: SessionDep, provider: ProviderDep) -> list[TransactionOut]:
    """A band's purchases: only if it's linked to YOUR account (403 otherwise, even if it doesn't exist)."""
    band = my_band(session, user)
    if band is None or normalize_code(code) != band.code:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "That's not your wristband")
    sync(session, provider, band)
    return _band_out(session, band, provider.simulated).recent
