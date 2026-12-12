from typing import Annotated

from fastapi import APIRouter, Depends
from sqlmodel import Session, col, select

from .db import get_session
from .models import Notification, NotificationCreate

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/notifications", tags=["notifications"])


def send_notification_to_client(
    session: Session,
    client_id: str,
    title: str,
    body: str,
) -> Notification:
    """Queue a notification to be shown on the target client."""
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
    """Return all undelivered notifications for a client and mark them delivered."""
    statement = (
        select(Notification)
        .where(Notification.client_id == client_id, Notification.delivered == False)  # noqa: E712
        .order_by(col(Notification.id).asc())
    )
    items = list(session.exec(statement))
    if not items:
        return []
    for item in items:
        item.delivered = True
        session.add(item)
    session.commit()
    for item in items:
        session.refresh(item)
    return items


@router.post("", response_model=Notification, status_code=201)
def create_notification(body: NotificationCreate, session: SessionDep) -> Notification:
    return send_notification_to_client(
        session,
        client_id=body.client_id,
        title=body.title,
        body=body.body,
    )


@router.get("/{client_id}/pending", response_model=list[Notification])
def get_pending_notifications(client_id: str, session: SessionDep) -> list[Notification]:
    return pop_pending_notifications(session, client_id)
