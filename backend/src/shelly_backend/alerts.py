"""Crew alert buttons: SOS, bring me water, the artist is on stage, meet at our spot.

One tap notifies everyone else in your crew through the existing notification
queue (`notifications.py`). It's one-way on purpose: no replies.

Festival signal is bad, so the phone keeps an alert until it gets through
(`src/alerts/outbox.ts`). That's why:
- the phone picks the alert id: a retry of the same alert is recognised and
  never notifies the crew twice;
- the phone says when the button was pressed: a late alert says so, and one
  that's no longer useful (the artist came on stage an hour ago) is dropped.

Bluetooth delivery between nearby phones can be added later on the phone side;
the server part stays the same.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete
from sqlmodel import Session, col, select

from .auth import CurrentUser, RateLimiter, account_deletion_hooks
from .crews import _members, _membership
from .db import get_session
from .models import AlertCreate, AlertOut, CrewAlert, Notification, User

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/alerts", tags=["alerts"])

# After this long without signal an alert isn't worth sending any more.
EXPIRES_AFTER = {
    "sos": timedelta(hours=2),
    "water": timedelta(minutes=30),
    "on_stage": timedelta(minutes=20),
    "meet_up": timedelta(minutes=30),
}
# Tapping the same button again this soon is treated as the same alert, so a
# nervous double tap doesn't buzz the crew twice.
SAME_KIND_COOLDOWN = timedelta(seconds=30)
# Shown as "late" when it arrives this long after the tap.
LATE_AFTER = timedelta(minutes=2)
# A location taken this long before the tap is labelled "last known".
OLD_LOCATION_AFTER = timedelta(minutes=2)

alert_limiter = RateLimiter(max_events=20, window_seconds=10 * 60)

# Recipients may use either language, and notifications are plain text, so each
# message carries both (EN first, then RO).
MESSAGES: dict[str, tuple[str, str]] = {
    "sos": ("🆘 SOS · {name}", "{name} needs help right now.\n{name} are nevoie de ajutor acum."),
    "water": ("💧 {name} needs water", "Bring {name} some water.\nAdu-i apă lui {name}."),
    "on_stage": (
        "🎤 It's starting! · {name}",
        "The artist is on stage, come now!\nArtistul a urcat pe scenă, vino acum!",
    ),
    "meet_up": (
        "📍 Meet at our spot · {name}",
        "{name}: meet at our spot!\n{name}: ne vedem la locul nostru!",
    ),
}
# Location only goes with an SOS: in an emergency, finding the person matters
# most. Everything else works without it (faster, and nobody's location is shared).
SHARES_LOCATION = {"sos"}


def _utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


def _out(alert: CrewAlert) -> AlertOut:
    return AlertOut(
        id=alert.id,
        kind=alert.kind,
        status=alert.status,
        sent_to=alert.sent_to,
        pressed_at=_utc(alert.pressed_at),
        sent_at=_utc(alert.sent_at),
    )


def compose(
    kind: str, name: str, body: AlertCreate, pressed_at: datetime, late_by: timedelta
) -> tuple[str, str]:
    title, text = MESSAGES[kind]
    lines = [text.format(name=name)]
    if kind in SHARES_LOCATION and body.latitude is not None and body.longitude is not None:
        where = f"https://maps.google.com/?q={body.latitude:.5f},{body.longitude:.5f}"
        if body.accuracy_m is not None:
            where += f" (±{round(body.accuracy_m)} m)"
        # GPS often fails in a dense crowd, so the phone may send the last place
        # it knew. Say how old it is, so the crew knows to look around there.
        located_at = min(_utc(body.located_at), pressed_at) if body.located_at else pressed_at
        age = pressed_at - located_at
        if age >= OLD_LOCATION_AFTER:
            minutes = int(age.total_seconds() // 60)
            lines.append(
                f"📍 Last known location, {minutes} min before the SOS"
                f" · Ultima locație cunoscută, cu {minutes} min înainte de SOS:\n{where}"
            )
        else:
            lines.append(f"📍 {where}")
    if late_by >= LATE_AFTER:
        minutes = int(late_by.total_seconds() // 60)
        lines.append(f"⏱ Sent {minutes} min ago (no signal) · Trimis acum {minutes} min (fără semnal)")
    return title.format(name=name), "\n".join(lines)


@router.post("", response_model=AlertOut)
def send_alert(body: AlertCreate, user: CurrentUser, session: SessionDep) -> AlertOut:
    assert user.id is not None
    now = datetime.now(UTC)

    # A retry of an alert that already got through: answer the same, notify no one.
    existing = session.get(CrewAlert, body.id)
    if existing is not None:
        if existing.sender_id != user.id:
            raise HTTPException(status.HTTP_409_CONFLICT, "Alert id already used")
        return _out(existing)

    membership = _membership(session, user)
    if membership is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You're not in a crew")

    key = str(user.id)
    if alert_limiter.blocked(key):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Too many alerts. Wait a few minutes."
        )

    # Phones' clocks can be a little ahead; never treat an alert as from the future.
    pressed_at = min(_utc(body.pressed_at), now) if body.pressed_at else now
    alert = CrewAlert(
        id=body.id,
        sender_id=user.id,
        crew_id=membership.crew_id,
        kind=body.kind,
        pressed_at=pressed_at,
        sent_at=now,
        status="sent",
    )

    recent = session.exec(
        select(CrewAlert).where(
            CrewAlert.sender_id == user.id,
            CrewAlert.kind == body.kind,
            CrewAlert.status == "sent",
            col(CrewAlert.pressed_at) >= pressed_at - SAME_KIND_COOLDOWN,
        )
    ).first()

    if now - pressed_at > EXPIRES_AFTER[body.kind]:
        alert.status = "expired"
    elif recent is not None:
        alert.status = "duplicate"
    else:
        alert_limiter.hit(key)
        title, text = compose(body.kind, user.display_name, body, pressed_at, now - pressed_at)
        for member in _members(session, membership.crew_id):
            if member.user_id == user.id:
                continue
            friend = session.get(User, member.user_id)
            if friend is None:
                continue
            # Same row notifications.py queues, added in this transaction so the
            # alert and its notifications are saved together or not at all.
            session.add(Notification(client_id=friend.username, title=title, body=text))
            alert.sent_to += 1

    session.add(alert)
    session.commit()
    session.refresh(alert)
    return _out(alert)


def delete_user_alerts(session: Session, user: User) -> None:
    session.exec(delete(CrewAlert).where(col(CrewAlert.sender_id) == user.id))


account_deletion_hooks.append(delete_user_alerts)
