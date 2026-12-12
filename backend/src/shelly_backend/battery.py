"""Battery readings: a user's phone/laptop battery over the festival.

Each reading belongs to the logged-in user. Routes never take a user id from
the request, so nobody can read or delete someone else's readings.

The frontend uses the browser Battery Status API where it exists (Android
WebView/Chromium, desktop Chromium) and falls back to manual logging elsewhere
(Firefox, iOS).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlmodel import Session, col, delete, select

from .auth import CurrentUser, account_deletion_hooks
from .db import get_session
from .models import BatteryReading, BatteryReadingCreate, BatteryReadingOut, User

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/battery", tags=["battery"])


def delete_battery_data(session: Session, user: User) -> None:
    """Account deletion hook: drop every battery reading this user logged (GDPR)."""
    session.exec(delete(BatteryReading).where(BatteryReading.user_id == user.id))


# Per-user data must not survive account deletion.
account_deletion_hooks.append(delete_battery_data)


@router.post("", response_model=BatteryReadingOut, status_code=201)
def create_battery_reading(
    body: BatteryReadingCreate, session: SessionDep, user: CurrentUser
) -> BatteryReading:
    # device_name/note are trimmed by BatteryReadingCreate's validator, so a
    # whitespace-only device name is a 422 before we get here.
    reading = BatteryReading(user_id=user.id, **body.model_dump())  # type: ignore[arg-type]
    session.add(reading)
    session.commit()
    session.refresh(reading)
    return reading


@router.get("", response_model=list[BatteryReadingOut])
def list_battery_readings(
    session: SessionDep,
    user: CurrentUser,
    device_name: str | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[BatteryReading]:
    statement = select(BatteryReading).where(BatteryReading.user_id == user.id)
    if device_name:
        statement = statement.where(BatteryReading.device_name == device_name.strip())
    statement = statement.order_by(col(BatteryReading.id).desc()).limit(limit)
    return list(session.exec(statement))


@router.delete("/{reading_id}", status_code=204)
def delete_battery_reading(
    reading_id: int, session: SessionDep, user: CurrentUser
) -> Response:
    reading = session.get(BatteryReading, reading_id)
    # A reading that exists but belongs to someone else is a 404, not a 403:
    # don't tell an attacker that an id is taken.
    if reading is None or reading.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Battery reading not found")
    session.delete(reading)
    session.commit()
    return Response(status_code=204)
