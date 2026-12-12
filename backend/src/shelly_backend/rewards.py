"""Daily goals and sponsor rewards (#39).

Each festival day the crew has a goal: keep Shelly's health, averaged over the
day, at or above a percentage. Make it and everyone in the crew gets a small
sponsor reward for that day (a free water, a discount code). The goals get a
little harder each day.

There's also a story streak: if every member of the crew shares Shelly's status
to their story on all five days, the crew is entered into the giveaway for next
year's tickets. We can't see Instagram, so a share counts when the phone's share
sheet opened with the story image.

How a day is judged
- Shelly's health is worked out on the phone. While the app is open it reports
  it here at most once every few minutes (`HealthSample`).
- The day's result is each member's average, averaged across the crew: someone
  who keeps the app open all day doesn't count more than someone who checks in.
- A festival day runs 08:00 to 08:00 Romanian time, so a night at the main stage
  belongs to the day it started on.
- A day is judged once it's over; a day with almost no data is missed.

The sponsors are the team's made-up ones (`public/sponsors/`) and every code
starts with DEMO: none of this is a real offer.

Demo mode (SHELLY_DEMO=1) has no real festival dates: the app shows a day
switcher instead, which moves everyone to another festival day.
"""

import os
import secrets
import time
from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, col, select

from .auth import CurrentUser, account_deletion_hooks, demo_enabled
from .crews import _members, _membership
from .db import get_session
from .models import (
    HealthReport,
    HealthSample,
    RewardCode,
    RewardCodeOut,
    RewardDayOut,
    RewardsOut,
    StoryMemberOut,
    StoryShare,
    User,
)

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/rewards", tags=["rewards"])

FESTIVAL_DAYS = 5
# Day 1 of the festival. Set SHELLY_FESTIVAL_START=YYYY-MM-DD once the dates are out.
DEFAULT_FESTIVAL_START = "2027-07-07"
# 08:00 in Romania during the summer (UTC+3).
DAY_STARTS_AT_UTC = timedelta(hours=5)

# One goal per day: (percent, reward key the app translates, sponsor logo).
GOALS: dict[int, tuple[int, str, str]] = {
    1: (50, "water_free", "beach-please"),
    2: (65, "food_15", "kola-pop"),
    3: (70, "ridr_20", "ridr"),
    4: (75, "food_30", "kola-pop"),
    5: (75, "food_30", "kola-pop"),
}
CODE_PREFIX = {
    "water_free": "WATER",
    "food_15": "KOLA15",
    "ridr_20": "RIDR20",
    "food_30": "KOLA30",
}

# A phone's reports land in windows this long; one sample per window per person.
SAMPLE_WINDOW = timedelta(minutes=5)
DEMO_SAMPLE_WINDOW_S = 10
# A day needs this many samples from the crew to be judged at all (15 minutes
# of the app being open). Fewer, and the day is missed.
MIN_SAMPLES = 3
DEMO_MIN_SAMPLES = 1

# Demo mode only: the festival day everyone is on.
_demo_day = 1


def festival_start() -> date:
    return date.fromisoformat(os.environ.get("SHELLY_FESTIVAL_START", DEFAULT_FESTIVAL_START))


def day_start(day: int) -> datetime:
    """When festival day `day` (1-based) begins, in UTC."""
    first = datetime.combine(festival_start(), datetime.min.time(), tzinfo=UTC)
    return first + DAY_STARTS_AT_UTC + timedelta(days=day - 1)


def current_day(now: datetime | None = None) -> int:
    """0 before the festival, 1..5 during it, 6 once it's over."""
    if demo_enabled():
        return _demo_day
    now = now or datetime.now(UTC)
    if now < day_start(1):
        return 0
    return min(FESTIVAL_DAYS + 1, (now - day_start(1)) // timedelta(days=1) + 1)


def _slot(day: int, now: datetime) -> int:
    if demo_enabled():
        return int(time.time()) // DEMO_SAMPLE_WINDOW_S
    return int((now - day_start(day)) // SAMPLE_WINDOW)


def _min_samples() -> int:
    return DEMO_MIN_SAMPLES if demo_enabled() else MIN_SAMPLES


def _utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


def crew_day_average(session: Session, user_ids: list[int], day: int) -> tuple[float | None, int]:
    """The crew's average health for a day, and how many samples it rests on.

    Each member's own average first, then the average of those: a member who
    never opened the app doesn't drag the crew down, and one who never closed
    it doesn't outweigh the others."""
    if not user_ids:
        return None, 0
    samples = session.exec(
        select(HealthSample).where(
            col(HealthSample.user_id).in_(user_ids), HealthSample.day == day
        )
    ).all()
    per_user: dict[int, list[int]] = {}
    for s in samples:
        per_user.setdefault(s.user_id, []).append(s.percent)
    if not per_user:
        return None, 0
    averages = [sum(v) / len(v) for v in per_user.values()]
    return round(sum(averages) / len(averages), 1), len(samples)


def _won(average: float | None, samples: int, goal: int) -> bool:
    return average is not None and samples >= _min_samples() and average >= goal


def _new_code(session: Session, reward: str) -> str:
    while True:
        code = f"DEMO-{CODE_PREFIX[reward]}-{secrets.token_hex(3).upper()}"
        if session.exec(select(RewardCode).where(RewardCode.code == code)).first() is None:
            return code


def rewards_state(session: Session, user: User) -> RewardsOut:
    assert user.id is not None
    today = current_day()
    membership = _membership(session, user)
    members = _members(session, membership.crew_id) if membership else []
    member_ids = [m.user_id for m in members]

    days: list[RewardDayOut] = []
    for day in range(1, FESTIVAL_DAYS + 1):
        goal, reward, sponsor = GOALS[day]
        average, samples = crew_day_average(session, member_ids, day)
        if day > today:
            state = "upcoming"
        elif day == today:
            state = "today"
        else:
            state = "won" if _won(average, samples, goal) else "missed"
        days.append(
            RewardDayOut(
                day=day,
                date=(festival_start() + timedelta(days=day - 1)).isoformat(),
                goal=goal,
                reward=reward,
                sponsor=sponsor,
                status=state,
                average=average,
                samples=samples,
            )
        )

    # Hand out the codes this person won. Only someone who was already in the
    # crew when the day ended gets one: joining afterwards doesn't count.
    # Two tabs (or a React StrictMode double effect) can ask at the same moment,
    # so a unique-constraint clash is retried instead of surfacing as a 500.
    for _ in range(3):
        issued = {
            c.day for c in session.exec(select(RewardCode).where(RewardCode.user_id == user.id))
        }
        pending = [
            d
            for d in days
            if d.status == "won"
            and d.day not in issued
            and membership is not None
            and (demo_enabled() or _utc(membership.joined_at) < day_start(d.day + 1))
        ]
        if not pending:
            break
        try:
            for d in pending:
                session.add(RewardCode(user_id=user.id, day=d.day, code=_new_code(session, d.reward)))
            session.commit()
            break
        except IntegrityError:
            # Another request won the race: roll back and re-read what exists.
            session.rollback()

    codes = [
        RewardCodeOut(day=c.day, reward=GOALS[c.day][1], sponsor=GOALS[c.day][2], code=c.code)
        for c in session.exec(
            select(RewardCode).where(RewardCode.user_id == user.id).order_by(col(RewardCode.day))
        )
    ]

    shares: dict[int, set[int]] = {uid: set() for uid in member_ids}
    if member_ids:
        for s in session.exec(select(StoryShare).where(col(StoryShare.user_id).in_(member_ids))):
            shares[s.user_id].add(s.day)
    story = []
    for m in members:
        friend = session.get(User, m.user_id)
        if friend is None:
            continue
        story.append(
            StoryMemberOut(
                user_id=m.user_id,
                display_name=friend.display_name,
                days=[d in shares[m.user_id] for d in range(1, FESTIVAL_DAYS + 1)],
            )
        )
    mine = session.exec(
        select(StoryShare).where(StoryShare.user_id == user.id, StoryShare.day == today)
    ).first()

    return RewardsOut(
        festival_start=festival_start().isoformat(),
        festival_days=FESTIVAL_DAYS,
        current_day=today,
        days=days,
        codes=codes,
        story=story,
        shared_today=mine is not None,
        giveaway_entered=bool(story) and all(all(m.days) for m in story),
        demo=demo_enabled(),
    )


# --- routes --------------------------------------------------------------------


@router.get("", response_model=RewardsOut)
def get_rewards(user: CurrentUser, session: SessionDep) -> RewardsOut:
    return rewards_state(session, user)


@router.post("/health", status_code=status.HTTP_204_NO_CONTENT)
def report_health(body: HealthReport, user: CurrentUser, session: SessionDep) -> Response:
    """The phone saying how Shelly is doing. Ignored outside the festival."""
    assert user.id is not None
    day = current_day()
    if 1 <= day <= FESTIVAL_DAYS:
        now = datetime.now(UTC)
        slot = _slot(day, now)
        # One row per user/day/slot: two requests in the same few minutes (a
        # double effect, a retry) must update it, not 500 on the unique index.
        for _ in range(2):
            sample = session.exec(
                select(HealthSample).where(
                    HealthSample.user_id == user.id,
                    HealthSample.day == day,
                    HealthSample.slot == slot,
                )
            ).first()
            if sample is None:
                sample = HealthSample(user_id=user.id, day=day, slot=slot, percent=body.percent)
            else:
                # Same few minutes: keep the latest reading, not one per request.
                sample.percent = body.percent
                sample.recorded_at = now
            session.add(sample)
            try:
                session.commit()
                break
            except IntegrityError:
                session.rollback()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/story", response_model=RewardsOut)
def story_shared(user: CurrentUser, session: SessionDep) -> RewardsOut:
    """The phone opened the share sheet with Shelly's status story."""
    assert user.id is not None
    day = current_day()
    if 1 <= day <= FESTIVAL_DAYS:
        exists = session.exec(
            select(StoryShare).where(StoryShare.user_id == user.id, StoryShare.day == day)
        ).first()
        if exists is None:
            session.add(StoryShare(user_id=user.id, day=day))
            try:
                session.commit()
            except IntegrityError:
                # Already counted by a racing request; one share per day.
                session.rollback()
    return rewards_state(session, user)


class DemoDay(BaseModel):
    day: int = Field(ge=0, le=FESTIVAL_DAYS + 1)


@router.post("/demo/day", response_model=RewardsOut)
def set_demo_day(body: DemoDay, user: CurrentUser, session: SessionDep) -> RewardsOut:
    """Demo mode only: move everyone to another festival day.

    Going back to before the festival starts the demo over: every reading,
    code and story share is wiped (demo databases only)."""
    global _demo_day
    if not demo_enabled():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    _demo_day = body.day
    if body.day == 0:
        for table in (HealthSample, RewardCode, StoryShare):
            session.exec(delete(table))
        session.commit()
    return rewards_state(session, user)


def reset_demo_day() -> None:
    global _demo_day
    _demo_day = 1


def delete_user_rewards(session: Session, user: User) -> None:
    for table in (HealthSample, RewardCode, StoryShare):
        session.exec(delete(table).where(col(table.user_id) == user.id))  # type: ignore[attr-defined]


account_deletion_hooks.append(delete_user_rewards)
