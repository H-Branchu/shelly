"""Live location sharing scoped strictly to the caller's crew.

Privacy & GDPR:
- Locations are only ever visible to members of the caller's current crew.
- Deleting an account deletes the user's location row via account_deletion_hooks.
"""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlmodel import Session, delete, select

from .auth import CurrentUser, account_deletion_hooks
from .db import get_session
from .models import (
    CrewMember,
    CrewMemberLocationOut,
    LocationUpdate,
    User,
    UserLocation,
)

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(tags=["locations"])

# Demo positions inside the Beach, Please! (Costinesti) festival grounds for pitch mode.
_DEMO_POSITIONS: dict[str, tuple[float, float]] = {
    "ana": (43.9546, 28.6344),    # Near Main Stage
    "mihai": (43.9531, 28.6368),  # Near Beach & Chill Zone
    "alex": (43.9554, 28.6373),   # Near Food Court / Water Station
}


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


def _delete_user_location(session: Session, user: User) -> None:
    if user.id is not None:
        session.exec(delete(UserLocation).where(UserLocation.user_id == user.id))  # type: ignore[arg-type]


account_deletion_hooks.append(_delete_user_location)


def seed_demo_locations(session: Session) -> None:
    """Place demo crew accounts inside the festival map if they have no location yet."""
    for username, (lat, lon) in _DEMO_POSITIONS.items():
        user = session.exec(select(User).where(User.username == username)).first()
        if user is None or user.id is None:
            continue
        if session.get(UserLocation, user.id) is not None:
            continue
        session.add(
            UserLocation(
                user_id=user.id,
                lat=lat,
                lon=lon,
                accuracy=8.0,
                updated_at=datetime.now(UTC),
            )
        )
    session.commit()


@router.put("/location", response_model=CrewMemberLocationOut)
def update_my_location(
    body: LocationUpdate,
    user: CurrentUser,
    session: SessionDep,
) -> CrewMemberLocationOut:
    assert user.id is not None
    now = datetime.now(UTC)
    existing = session.get(UserLocation, user.id)
    if existing is None:
        existing = UserLocation(
            user_id=user.id,
            lat=body.lat,
            lon=body.lon,
            accuracy=body.accuracy,
            updated_at=now,
        )
    else:
        existing.lat = body.lat
        existing.lon = body.lon
        existing.accuracy = body.accuracy
        existing.updated_at = now
    session.add(existing)
    session.commit()
    session.refresh(existing)
    return CrewMemberLocationOut(
        user_id=user.id,
        username=user.username,
        display_name=user.display_name,
        lat=existing.lat,
        lon=existing.lon,
        accuracy=existing.accuracy,
        updated_at=_utc(existing.updated_at),
    )


@router.get("/crew/locations", response_model=list[CrewMemberLocationOut])
def get_crew_locations(
    user: CurrentUser,
    session: SessionDep,
) -> list[CrewMemberLocationOut]:
    assert user.id is not None
    membership = session.get(CrewMember, user.id)
    if membership is None:
        return []

    members = list(
        session.exec(select(CrewMember).where(CrewMember.crew_id == membership.crew_id))
    )
    results: list[CrewMemberLocationOut] = []
    for member in members:
        loc = session.get(UserLocation, member.user_id)
        if loc is None:
            continue
        u = session.get(User, member.user_id)
        if u is None or u.id is None:
            continue
        results.append(
            CrewMemberLocationOut(
                user_id=u.id,
                username=u.username,
                display_name=u.display_name,
                lat=loc.lat,
                lon=loc.lon,
                accuracy=loc.accuracy,
                updated_at=_utc(loc.updated_at),
            )
        )
    return results
