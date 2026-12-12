"""The crew's shared Shelly (#38): one avatar for the whole crew.

How it works:
- Each phone still works out its own Shelly inputs (sun, water, food, drinks)
  and reports them here (PUT /crew/avatar/vitals).
- GET /crew/avatar averages the crew's fresh reports, so every phone draws the
  same Shelly from the same numbers. An average, not the worst: one crewmate
  skipping water dents Shelly a bit but doesn't wreck everyone's day.
- The 30-minute "crew apart" timer comes from proximity.py (live locations).
- The server then works out Shelly's state from those numbers (avatar_engine.py)
  and keeps it per crew (CrewShelly), so every phone shows the same health,
  mood and status line, not each phone its own reading of the same numbers.
- Crew totals (steps, water from the wristband) come from the stats table and
  count only crewmates who opted in to it, exactly like GET /stats. A total
  over everyone would leak a private number by subtraction in a crew of two.

Every route works on the caller's crew, from the login token; none takes a crew id.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, col, delete, select

from .auth import CurrentUser, account_deletion_hooks
from .avatar_engine import SURVIVAL_THRESHOLD, VitalsInput, evaluate
from .db import get_session
from .god import with_god_vitals
from .models import (
    AvatarVitals,
    AvatarVitalsUpdate,
    CrewAvatarOut,
    CrewMember,
    CrewShelly,
    CrewTotalsOut,
    GlobalClock,
    SharedVitalsOut,
    ShellyStateOut,
    StatsConsent,
    User,
    UserOverride,
    UserStats,
)
from .proximity import crew_points, split_minutes, update_proximity

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/crew/avatar", tags=["crew avatar"])

# A report older than this is someone who closed the app hours ago: their
# numbers no longer say anything about how the crew is doing now.
VITALS_TTL = timedelta(hours=2)

# Demo crew vitals for the pitch: a healthy-ish crew, so the shared Shelly is
# alive on stage and the presenter's buttons visibly move the average.
_DEMO_VITALS: dict[str, AvatarVitalsUpdate] = {
    "demo_ana": AvatarVitalsUpdate(
        uv_index=7, uv_exposure_minutes=20, in_shade=False, water_purchases=3,
        minutes_since_last_water=20, food_recent=1,
    ),
    "demo_ioana": AvatarVitalsUpdate(
        uv_index=7, uv_exposure_minutes=10, in_shade=True, water_purchases=2,
        minutes_since_last_water=35, food_recent=0,
    ),
    "demo_radu": AvatarVitalsUpdate(
        uv_index=7, uv_exposure_minutes=30, in_shade=False, water_purchases=2,
        minutes_since_last_water=40, food_recent=2,
    ),
}


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


def delete_avatar_vitals(session: Session, user: User) -> None:
    """Account deletion hook (GDPR)."""
    session.exec(delete(AvatarVitals).where(AvatarVitals.user_id == user.id))  # type: ignore[arg-type]


account_deletion_hooks.append(delete_avatar_vitals)


def average_vitals(rows: list[AvatarVitals]) -> SharedVitalsOut | None:
    """The crew's Shelly inputs from each member's own (pure, for tests).

    Numbers are averaged; shade follows the majority (ties: in the shade).
    Drinks use the most recent one: an "average time" of two energy drinks is a
    moment nobody drank anything. Sleep averages only the members whose phone
    could tell (no number from a desktop isn't a night of zero sleep).
    """
    if not rows:
        return None
    n = len(rows)

    def avg(values: list[float]) -> float:
        return sum(values) / n

    energy = [r.energy_at_ms for r in rows if r.energy_at_ms is not None]
    alcohol = [r.alcohol_at_ms for r in rows if r.alcohol_at_ms is not None]
    slept = [r.sleep_hours for r in rows if r.sleep_hours is not None]
    return SharedVitalsOut(
        uv_index=round(avg([r.uv_index for r in rows]), 1),
        uv_exposure_minutes=round(avg([r.uv_exposure_minutes for r in rows])),
        in_shade=sum(r.in_shade for r in rows) * 2 >= n,
        water_purchases=round(avg([r.water_purchases for r in rows])),
        minutes_since_last_water=round(avg([r.minutes_since_last_water for r in rows])),
        food_recent=round(avg([r.food_recent for r in rows])),
        energy_at_ms=max(energy) if energy else None,
        alcohol_at_ms=max(alcohol) if alcohol else None,
        alcohol_recent=round(avg([r.alcohol_recent for r in rows])),
        sleep_hours=round(sum(slept) / len(slept), 1) if slept else None,
    )


def _crew_member_ids(session: Session, user: User) -> tuple[int, list[int]]:
    membership = session.get(CrewMember, user.id)
    if membership is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You're not in a crew")
    ids = list(session.exec(select(CrewMember.user_id).where(CrewMember.crew_id == membership.crew_id)))
    return membership.crew_id, ids


def crew_totals(session: Session, member_ids: list[int]) -> CrewTotalsOut:
    shared = list(
        session.exec(
            select(StatsConsent.user_id).where(
                StatsConsent.shared == True,  # noqa: E712
                col(StatsConsent.user_id).in_(member_ids),
            )
        )
    )
    stats = list(session.exec(select(UserStats).where(col(UserStats.user_id).in_(shared)))) if shared else []
    return CrewTotalsOut(
        steps=sum(s.steps for s in stats),
        water_ml=sum(s.water_ml for s in stats),
        members_counted=len(shared),
    )


def festival_now_ms(session: Session, now: datetime) -> int:
    """The festival clock the phones use (real time + the god panel's offset)."""
    clock = session.get(GlobalClock, 1)
    return int(now.timestamp() * 1000) + (clock.offset_ms if clock else 0)


def pinned_split_minutes(session: Session, member_ids: list[int]) -> int | None:
    """The god panel's "crew apart" pin on anyone in the crew wins (largest one)."""
    pins = [
        o.crew_split_minutes
        for o in session.exec(select(UserOverride).where(col(UserOverride.user_id).in_(member_ids)))
        if o.crew_split_minutes is not None
    ]
    return max(pins) if pins else None


def update_crew_shelly(
    session: Session,
    crew_id: int,
    vitals: SharedVitalsOut | None,
    members_reporting: int,
    split_minutes_now: int,
    now: datetime,
) -> tuple[CrewShelly, ShellyStateOut | None]:
    """Work out the crew's Shelly from its stats and keep it. Commits."""
    row = session.get(CrewShelly, crew_id) or CrewShelly(crew_id=crew_id)
    row.crew_split_minutes = split_minutes_now
    row.members_reporting = members_reporting
    row.updated_at = now
    state: ShellyStateOut | None = None
    if vitals is not None:
        for name, value in vitals.model_dump().items():
            setattr(row, name, value)
        result = evaluate(
            VitalsInput(
                uv_index=vitals.uv_index,
                uv_exposure_minutes=vitals.uv_exposure_minutes,
                in_shade=vitals.in_shade,
                water_purchases=vitals.water_purchases,
                minutes_since_last_water=vitals.minutes_since_last_water,
                food_recent=vitals.food_recent,
                crew_split_minutes=split_minutes_now,
                energy_at_ms=vitals.energy_at_ms,
                alcohol_at_ms=vitals.alcohol_at_ms,
                alcohol_recent=vitals.alcohol_recent,
                sleep_hours=vitals.sleep_hours,
                now_ms=festival_now_ms(session, now),
                ever_dropped_below_threshold=row.ever_below_threshold,
            )
        )
        if result.health_percent < SURVIVAL_THRESHOLD:
            row.ever_below_threshold = True
            result.early_ticket_eligible = False
        row.health_percent = result.health_percent
        row.base_state = result.base_state
        row.status_code = result.status_code
        state = ShellyStateOut(**result.__dict__)
    session.add(row)
    session.commit()
    session.refresh(row)
    return row, state


@router.put("/vitals", status_code=204)
def report_vitals(body: AvatarVitalsUpdate, user: CurrentUser, session: SessionDep) -> Response:
    """Store the caller's own Shelly inputs. Works without a crew too, so joining
    one later doesn't start from nothing."""
    row = session.get(AvatarVitals, user.id)
    if row is None:
        row = AvatarVitals(user_id=user.id)  # type: ignore[arg-type]
    for field, value in body.model_dump().items():
        setattr(row, field, value)
    row.updated_at = datetime.now(UTC)
    session.add(row)
    session.commit()
    return Response(status_code=204)


@router.get("", response_model=CrewAvatarOut)
def get_crew_avatar(user: CurrentUser, session: SessionDep) -> CrewAvatarOut:
    crew_id, member_ids = _crew_member_ids(session, user)
    now = datetime.now(UTC)

    # Reading moves the timer too, so it keeps running while nobody moves.
    proximity = update_proximity(session, crew_id, now)

    fresh_after = now - VITALS_TTL
    fresh = {
        r.user_id: r
        for r in session.exec(select(AvatarVitals).where(col(AvatarVitals.user_id).in_(member_ids)))
        if _utc(r.updated_at) >= fresh_after
    }
    now_ms = festival_now_ms(session, now)
    # The god panel's pins and drinks are laid over each member, closed phones included.
    reports = [
        r
        for uid in member_ids
        if (r := with_god_vitals(session, uid, fresh.get(uid), now_ms)) is not None
    ]
    apart_since = _utc(proximity.apart_since) if proximity.apart_since else None
    pinned = pinned_split_minutes(session, member_ids)
    split_now = pinned if pinned is not None else split_minutes(apart_since, now)
    vitals = average_vitals(reports)
    _, state = update_crew_shelly(session, crew_id, vitals, len(reports), split_now, now)
    return CrewAvatarOut(
        vitals=vitals,
        state=state,
        members_reporting=len(reports),
        crew_size=len(member_ids),
        crew_split_minutes=split_now,
        apart_since=apart_since,
        spread_m=proximity.spread_m,
        members_located=len(crew_points(session, crew_id, now)),
        totals=crew_totals(session, member_ids),
    )


def seed_demo_vitals(session: Session) -> None:
    """Give the demo crew fresh vitals on startup (SHELLY_DEMO=1).

    Always rewritten: nobody uses these accounts' phones, and the pitch reuses
    one database, so yesterday's rows would otherwise have aged out."""
    now = datetime.now(UTC)
    for username, vitals in _DEMO_VITALS.items():
        user = session.exec(select(User).where(User.username == username)).first()
        if user is None or user.id is None:
            continue
        row = session.get(AvatarVitals, user.id) or AvatarVitals(user_id=user.id)
        for field, value in vitals.model_dump().items():
            setattr(row, field, value)
        row.updated_at = now
        session.add(row)
    session.commit()
