"""Live location sharing scoped strictly to the caller's crew.

Privacy & GDPR:
- Locations are only ever visible to members of the caller's current crew.
- A location is "live" only while it is fresh: readers never see rows older than
  LOCATION_TTL, so a forgotten "share" cannot expose yesterday's position.
- Users can erase their location at any time (`DELETE /location`); the app calls
  it when sharing stops. Deleting an account also deletes the row.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, delete, select

from .auth import CurrentUser, account_deletion_hooks
from .db import get_session
from .god import pinned_location
from .proximity import LOCATION_TTL, is_fresh, update_proximity
from .models import (
    CrewMeetup,
    CrewMeetupOut,
    CrewMeetupUpdate,
    CrewMember,
    CrewMemberLocationOut,
    LocationUpdate,
    User,
    UserLocation,
)

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(tags=["locations"])

# Demo crew accounts from crews.py. The seed must match those usernames, or the
# map has nobody to show in the pitch.
# Coordinates sit inside the Beach, Please! / Nibiru (Costinesti) map bbox, all
# within ~60 m of Main Stage: the demo crew starts together, so the shared Shelly
# is happy until the god panel drags someone away (proximity.py).
_DEMO_POSITIONS: dict[str, tuple[float, float]] = {
    "demo_ana": (43.9637, 28.6412),  # Main Stage
    "demo_ioana": (43.9640, 28.6417),  # Main Stage, left side
    "demo_radu": (43.9634, 28.6418),  # Main Stage, bar
}

__all__ = ["LOCATION_TTL", "router", "seed_demo_locations"]
# Meetup pins stay visible for a full festival day/night before auto-expiring.
MEETUP_TTL = timedelta(hours=12)


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


def _delete_user_location(session: Session, user: User) -> None:
    if user.id is not None:
        session.exec(delete(UserLocation).where(UserLocation.user_id == user.id))  # type: ignore[arg-type]
        session.exec(delete(CrewMeetup).where(CrewMeetup.set_by_id == user.id))  # type: ignore[arg-type]


account_deletion_hooks.append(_delete_user_location)


def seed_demo_locations(session: Session) -> None:
    """Place the demo crew inside the festival map, and refresh dots that aged out.

    The pitch reuses one database, so a stale row must be moved back to "live"
    on startup: otherwise the demo crew disappears after LOCATION_TTL.
    """
    now = datetime.now(UTC)
    for username, (lat, lon) in _DEMO_POSITIONS.items():
        user = session.exec(select(User).where(User.username == username)).first()
        if user is None or user.id is None:
            continue
        existing = session.get(UserLocation, user.id)
        if existing is None:
            session.add(
                UserLocation(
                    user_id=user.id,
                    lat=lat,
                    lon=lon,
                    accuracy=8.0,
                    updated_at=now,
                )
            )
        elif _utc(existing.updated_at) < now - LOCATION_TTL:
            existing.lat = lat
            existing.lon = lon
            existing.accuracy = 8.0
            existing.updated_at = now
            session.add(existing)
    session.commit()


def _refresh_crew_proximity(session: Session, user: User, now: datetime) -> None:
    """Someone moved or stopped sharing: move the crew's apart timer now."""
    assert user.id is not None
    membership = session.get(CrewMember, user.id)
    if membership is not None:
        update_proximity(session, membership.crew_id, now)


@router.put("/location", response_model=CrewMemberLocationOut)
def update_my_location(
    body: LocationUpdate,
    user: CurrentUser,
    session: SessionDep,
) -> CrewMemberLocationOut:
    assert user.id is not None
    now = datetime.now(UTC)
    existing = session.get(UserLocation, user.id)
    if existing is not None and pinned_location(session, user.id):
        # The god panel holds this user's position: keep it fresh, ignore the GPS.
        existing.updated_at = now
    elif existing is None:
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
    _refresh_crew_proximity(session, user, now)
    return CrewMemberLocationOut(
        user_id=user.id,
        username=user.username,
        display_name=user.display_name,
        lat=existing.lat,
        lon=existing.lon,
        accuracy=existing.accuracy,
        updated_at=_utc(existing.updated_at),
    )


@router.delete("/location", status_code=204)
def stop_sharing_location(user: CurrentUser, session: SessionDep) -> Response:
    """Forget my position immediately ("Stop sharing").

    Idempotent: deleting when nothing is stored is still a 204.
    """
    assert user.id is not None
    if not pinned_location(session, user.id):  # a god-panel position is not the phone's to erase
        session.exec(delete(UserLocation).where(UserLocation.user_id == user.id))  # type: ignore[arg-type]
        session.commit()
        _refresh_crew_proximity(session, user, datetime.now(UTC))
    return Response(status_code=204)


@router.get("/crew/locations", response_model=list[CrewMemberLocationOut])
def get_crew_locations(
    user: CurrentUser,
    session: SessionDep,
) -> list[CrewMemberLocationOut]:
    assert user.id is not None
    membership = session.get(CrewMember, user.id)
    if membership is None:
        return []

    now = datetime.now(UTC)
    members = list(
        session.exec(select(CrewMember).where(CrewMember.crew_id == membership.crew_id))
    )
    results: list[CrewMemberLocationOut] = []
    for member in members:
        loc = session.get(UserLocation, member.user_id)
        if loc is None:
            continue
        updated_at = _utc(loc.updated_at)
        # Stale rows are treated as "not sharing": a live map must never show a
        # position someone stopped updating hours ago.
        if not is_fresh(session, loc, now):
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
                updated_at=updated_at,
            )
        )
    return results


@router.get("/crew/meetup", response_model=CrewMeetupOut | None)
def get_crew_meetup(
    user: CurrentUser,
    session: SessionDep,
) -> CrewMeetupOut | None:
    assert user.id is not None
    membership = session.get(CrewMember, user.id)
    if membership is None:
        return None
    row = session.get(CrewMeetup, membership.crew_id)
    if row is None:
        return None
    updated_at = _utc(row.updated_at)
    if updated_at < datetime.now(UTC) - MEETUP_TTL:
        return None
    return CrewMeetupOut(
        label=row.label,
        note=row.note,
        lat=row.lat,
        lon=row.lon,
        set_by_name=row.set_by_name,
        updated_at=updated_at,
    )


@router.put("/crew/meetup", response_model=CrewMeetupOut)
def set_crew_meetup(
    body: CrewMeetupUpdate,
    user: CurrentUser,
    session: SessionDep,
) -> CrewMeetupOut:
    assert user.id is not None
    membership = session.get(CrewMember, user.id)
    if membership is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You're not in a crew")
    now = datetime.now(UTC)
    row = session.get(CrewMeetup, membership.crew_id)
    if row is None:
        row = CrewMeetup(
            crew_id=membership.crew_id,
            set_by_id=user.id,
            set_by_name=user.display_name,
            label=body.label,
            note=body.note,
            lat=body.lat,
            lon=body.lon,
            updated_at=now,
        )
    else:
        row.set_by_id = user.id
        row.set_by_name = user.display_name
        row.label = body.label
        row.note = body.note
        row.lat = body.lat
        row.lon = body.lon
        row.updated_at = now
    session.add(row)
    session.commit()
    session.refresh(row)
    return CrewMeetupOut(
        label=row.label,
        note=row.note,
        lat=row.lat,
        lon=row.lon,
        set_by_name=row.set_by_name,
        updated_at=_utc(row.updated_at),
    )


@router.delete("/crew/meetup", status_code=204)
def clear_crew_meetup(user: CurrentUser, session: SessionDep) -> Response:
    assert user.id is not None
    membership = session.get(CrewMember, user.id)
    if membership is not None:
        session.exec(delete(CrewMeetup).where(CrewMeetup.crew_id == membership.crew_id))  # type: ignore[arg-type]
        session.commit()
    return Response(status_code=204)
