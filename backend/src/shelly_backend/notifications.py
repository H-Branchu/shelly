from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import update
from sqlmodel import Session

from .auth import CurrentUser
from .db import get_session
from .models import Notification, NotificationCreate, User

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/notifications", tags=["notifications"])


def send_notification_to_client(
    session: Session,
    client_id: str,
    title: str,
    body: str,
) -> Notification:
    """Queue a notification to be shown on the target client.

    This is the server-side entry point: a backend job can notify any user by
    username without going through HTTP. The HTTP routes below only let a
    logged-in user poll/send their own notifications.
    """
    notification = Notification(
        client_id=client_id,
        title=title,
        body=body,
    )
    session.add(notification)
    session.commit()
    session.refresh(notification)
    return notification


def pop_pending_notifications(session: Session, client_id: str) -> list[Notification]:
    """Return all undelivered notifications for a client and mark them delivered.

    The claim is a single UPDATE ... RETURNING statement, so two devices polling
    at the same time cannot both receive the same notification.
    """
    statement = (
        update(Notification)
        .where(Notification.client_id == client_id, Notification.delivered == False)  # noqa: E712
        .values(delivered=True)
        .returning(Notification)
    )
    items = list(session.execute(statement).scalars())
    session.commit()
    # commit() expires the attributes; reload them for the response.
    for item in items:
        session.refresh(item)
    return items


def _require_own_client_id(user: User, client_id: str) -> None:
    """Notifications are private: a client may only touch its own queue.

    `client_id` is the logged-in username, so without this check anyone could
    read (and drain) someone else's notifications or spoof a notification on
    their device.
    """
    if client_id.strip().lower() != user.username:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "You can only access your own notifications",
        )


@router.post("", response_model=Notification, status_code=201)
def create_notification(
    body: NotificationCreate, session: SessionDep, user: CurrentUser
) -> Notification:
    _require_own_client_id(user, body.client_id)
    return send_notification_to_client(
        session,
        client_id=user.username,
        title=body.title,
        body=body.body,
    )


@router.get("/{client_id}/pending", response_model=list[Notification])
def get_pending_notifications(
    client_id: str, session: SessionDep, user: CurrentUser
) -> list[Notification]:
    _require_own_client_id(user, client_id)
    return pop_pending_notifications(session, user.username)
