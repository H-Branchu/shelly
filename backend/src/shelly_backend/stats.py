"""Realtime stats: every Tauri client syncs its personal stats here, and each
user sees a table of themselves and their crewmates who opted in.

The table is crew-scoped on purpose: stats are personal (sleep, water), so a
stranger at the festival has no business seeing them even after you opt in.

Privacy by default: stats are invisible to other users until the owner flips
the consent switch (POST /stats/consent). Like everywhere else in this
codebase, the token decides who you are — a client can only ever write stats
for the logged-in user, never for someone else.
"""

import random
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlmodel import Session, col, delete, select

from .auth import DEMO_ACCOUNTS, CurrentUser, account_deletion_hooks
from .db import get_session
from .god import PINNABLE_STATS, pinned_stat_fields
from .models import ConsentUpdate, CrewMember, StatsConsent, StatsRow, StatsUpdate, User, UserStats

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/stats", tags=["stats"])


def delete_stats_data(session: Session, user: User) -> None:
    """Account deletion hook: drop the user's stats and their consent (GDPR)."""
    session.exec(delete(StatsConsent).where(StatsConsent.user_id == user.id))  # type: ignore[arg-type]
    session.exec(delete(UserStats).where(UserStats.user_id == user.id))  # type: ignore[arg-type]


# Per-user data must not survive account deletion.
account_deletion_hooks.append(delete_stats_data)


def _upsert_stats(session: Session, user_id: int, update: StatsUpdate) -> UserStats:
    row = session.get(UserStats, user_id)
    if row is None:
        row = UserStats(user_id=user_id)
        session.add(row)
    # Only the fields the client actually sent are touched; everything else
    # keeps its last synced value. Fields the god panel pinned are not the
    # phone's to change until the operator clears them.
    pinned = pinned_stat_fields(session, user_id)
    for field in PINNABLE_STATS:
        value = getattr(update, field)
        if value is not None and field not in pinned:
            setattr(row, field, value)
    row.updated_at = datetime.now(UTC)
    session.commit()
    session.refresh(row)
    return row


@router.post("", response_model=UserStats)
def push_stats(update: StatsUpdate, user: CurrentUser, session: SessionDep) -> UserStats:
    """Sync this user's stats. Each native feature posts only what it has."""
    return _upsert_stats(session, user.id, update)


@router.get("/me", response_model=UserStats)
def my_stats(user: CurrentUser, session: SessionDep) -> UserStats:
    """The user's own latest stats, shared or not."""
    row = session.get(UserStats, user.id)
    if row is None:
        # Zeros instead of a 404: "you haven't synced anything yet".
        return UserStats(user_id=user.id)
    return row


@router.get("/consent")
def get_consent(user: CurrentUser, session: SessionDep) -> ConsentUpdate:
    row = session.get(StatsConsent, user.id)
    return ConsentUpdate(shared=bool(row and row.shared))


@router.post("/consent")
def set_consent(update: ConsentUpdate, user: CurrentUser, session: SessionDep) -> ConsentUpdate:
    row = session.get(StatsConsent, user.id)
    if row is None:
        row = StatsConsent(user_id=user.id, shared=update.shared)
        session.add(row)
    else:
        row.shared = update.shared
        row.updated_at = datetime.now(UTC)
    session.commit()
    return ConsentUpdate(shared=bool(row.shared))


@router.get("", response_model=list[StatsRow])
def stats_table(user: CurrentUser, session: SessionDep) -> list[StatsRow]:
    """The realtime table: you and your crewmates who opted in, most steps first.

    Never the whole festival: without a crew you only ever see yourself.
    """
    visible_ids = {user.id}
    membership = session.get(CrewMember, user.id)
    if membership is not None:
        visible_ids.update(
            session.exec(select(CrewMember.user_id).where(CrewMember.crew_id == membership.crew_id))
        )
    consents = session.exec(
        select(StatsConsent).where(
            StatsConsent.shared == True,  # noqa: E712
            col(StatsConsent.user_id).in_(visible_ids),
        )
    )
    consents = list(consents)
    if not consents:
        return []

    user_ids = [c.user_id for c in consents]
    users = {u.id: u for u in session.exec(select(User).where(col(User.id).in_(user_ids)))}  # type: ignore[arg-type]
    stats = {s.user_id: s for s in session.exec(select(UserStats).where(col(UserStats.user_id).in_(user_ids)))}  # type: ignore[arg-type]

    rows = []
    for consent in consents:
        owner = users.get(consent.user_id)
        if owner is None:
            continue  # account deleted between the two queries
        synced = stats.get(consent.user_id)
        rows.append(
            StatsRow(
                user_id=owner.id,  # type: ignore[arg-type]
                username=owner.username,
                display_name=owner.display_name,
                steps=synced.steps if synced else 0,
                sleep_hours=synced.sleep_hours if synced else 0.0,
                water_ml=synced.water_ml if synced else 0,
                energy_drinks=synced.energy_drinks if synced else 0,
                alcoholic_drinks=synced.alcoholic_drinks if synced else 0,
                alcohol_units=synced.alcohol_units if synced else 0.0,
                food_items=synced.food_items if synced else 0,
                updated_at=synced.updated_at if synced else consent.updated_at,
            )
        )
    rows.sort(key=lambda row: row.steps, reverse=True)
    return rows


def seed_demo_stats(session: Session) -> None:
    """Give the demo accounts plausible, already-shared stats so the realtime
    table is alive on stage. Runs with SHELLY_DEMO=1, after seed_demo_accounts.
    Idempotent: only fills in what is missing."""
    for username, _display_name in DEMO_ACCOUNTS:
        user = session.exec(select(User).where(User.username == username)).first()
        if user is None:
            continue
        if session.get(UserStats, user.id) is None:
            session.add(
                UserStats(
                    user_id=user.id,  # type: ignore[arg-type]
                    steps=random.randint(2_000, 15_000),
                    sleep_hours=round(random.uniform(3.0, 9.0), 1),
                    water_ml=random.randint(500, 3_000),
                    energy_drinks=random.randint(0, 3),
                    alcoholic_drinks=(drinks := random.randint(0, 5)),
                    alcohol_units=round(drinks * 1.4, 1),
                    food_items=random.randint(0, 3),
                )
            )
        if session.get(StatsConsent, user.id) is None:
            session.add(StatsConsent(user_id=user.id, shared=True))
    session.commit()