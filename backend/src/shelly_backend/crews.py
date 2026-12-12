"""Crews: a group of friends at the festival who look after one shared Shelly.

- A user is in at most one crew. Creating a crew makes you its owner.
- Friends join with the crew's invite code (8 random characters, 7 days valid).
  The owner can generate a new code, which kills the old one.
- A crew holds at most MAX_CREW_SIZE people.
- Leaving: if the owner leaves, the longest-standing member becomes owner;
  if the last member leaves, the crew is deleted.
- The owner can remove members; a removed member immediately loses access.
- Every route works on the CALLER's crew (from the login token). No route takes a
  crew id from the request, so nobody can read or change another crew.
"""

import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, col, select

from .auth import CurrentUser, RateLimiter, account_deletion_hooks
from .db import get_session
from .models import (
    Crew,
    CrewCreate,
    CrewJoin,
    CrewMember,
    CrewMemberOut,
    CrewOut,
    User,
)

MAX_CREW_SIZE = 8
INVITE_LIFETIME = timedelta(days=7)
# No 0/O or 1/I/L, so codes are easy to read out loud and type.
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 8

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/crew", tags=["crew"])

# Stops anyone from guessing invite codes: 10 wrong codes per user per 10 minutes.
failed_joins = RateLimiter(max_events=10, window_seconds=10 * 60)


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)  # SQLite drops the timezone


def new_invite_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def normalize_code(code: str) -> str:
    """Accept 'k7pq-m3xa', 'K7PQ M3XA', etc."""
    return "".join(ch for ch in code.upper() if ch.isalnum())


def _membership(session: Session, user: User) -> CrewMember | None:
    return session.get(CrewMember, user.id)


def _members(session: Session, crew_id: int) -> list[CrewMember]:
    stmt = (
        select(CrewMember)
        .where(CrewMember.crew_id == crew_id)
        .order_by(col(CrewMember.joined_at), col(CrewMember.user_id))
    )
    return list(session.exec(stmt))


def _crew_out(session: Session, crew: Crew) -> CrewOut:
    members = []
    for m in _members(session, crew.id):  # type: ignore[arg-type]
        u = session.get(User, m.user_id)
        if u is None:
            continue
        members.append(
            CrewMemberOut(
                id=u.id,  # type: ignore[arg-type]
                username=u.username,
                display_name=u.display_name,
                is_owner=u.id == crew.owner_id,
                joined_at=m.joined_at,
            )
        )
    return CrewOut(
        id=crew.id,  # type: ignore[arg-type]
        name=crew.name,
        owner_id=crew.owner_id,
        invite_code=crew.invite_code,
        invite_expires_at=crew.invite_expires_at,
        max_size=MAX_CREW_SIZE,
        members=members,
    )


def _my_crew(session: Session, user: User) -> Crew:
    membership = _membership(session, user)
    crew = session.get(Crew, membership.crew_id) if membership else None
    if crew is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You're not in a crew")
    return crew


def _unique_code(session: Session) -> str:
    while True:
        code = new_invite_code()
        if session.exec(select(Crew).where(Crew.invite_code == code)).first() is None:
            return code


def remove_from_crew(session: Session, user: User) -> None:
    """Take the user out of their crew, handing over ownership or deleting an empty crew."""
    membership = _membership(session, user)
    if membership is None:
        return
    crew = session.get(Crew, membership.crew_id)
    session.delete(membership)
    session.flush()
    if crew is not None:
        remaining = _members(session, crew.id)  # type: ignore[arg-type]
        if not remaining:
            session.delete(crew)
        elif crew.owner_id == user.id:
            crew.owner_id = remaining[0].user_id  # longest-standing member
            session.add(crew)
    session.commit()


# Deleting an account takes the user out of their crew first.
account_deletion_hooks.append(remove_from_crew)


# --- routes --------------------------------------------------------------------


@router.get("", response_model=CrewOut | None)
def get_my_crew(user: CurrentUser, session: SessionDep) -> CrewOut | None:
    """The caller's crew, or null if they're not in one yet."""
    membership = _membership(session, user)
    crew = session.get(Crew, membership.crew_id) if membership else None
    return _crew_out(session, crew) if crew else None


@router.post("", response_model=CrewOut, status_code=201)
def create_crew(body: CrewCreate, user: CurrentUser, session: SessionDep) -> CrewOut:
    if _membership(session, user):
        raise HTTPException(status.HTTP_409_CONFLICT, "You're already in a crew")
    name = body.name.strip()
    if not name:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Give your crew a name")
    crew = Crew(
        name=name,
        owner_id=user.id,  # type: ignore[arg-type]
        invite_code=_unique_code(session),
        invite_expires_at=datetime.now(UTC) + INVITE_LIFETIME,
    )
    session.add(crew)
    session.flush()
    session.add(CrewMember(user_id=user.id, crew_id=crew.id))  # type: ignore[arg-type]
    session.commit()
    session.refresh(crew)
    return _crew_out(session, crew)


@router.post("/join", response_model=CrewOut)
def join_crew(body: CrewJoin, user: CurrentUser, session: SessionDep) -> CrewOut:
    key = str(user.id)
    if failed_joins.blocked(key):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong codes. Wait a few minutes."
        )
    if _membership(session, user):
        raise HTTPException(status.HTTP_409_CONFLICT, "You're already in a crew")
    code = normalize_code(body.code)
    crew = session.exec(select(Crew).where(Crew.invite_code == code)).first()
    if crew is None or _utc(crew.invite_expires_at) < datetime.now(UTC):
        failed_joins.hit(key)
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That invite code is wrong or expired")
    if len(_members(session, crew.id)) >= MAX_CREW_SIZE:  # type: ignore[arg-type]
        raise HTTPException(status.HTTP_409_CONFLICT, "That crew is full")
    session.add(CrewMember(user_id=user.id, crew_id=crew.id))  # type: ignore[arg-type]
    session.commit()
    return _crew_out(session, crew)


@router.post("/invite", response_model=CrewOut)
def new_invite(user: CurrentUser, session: SessionDep) -> CrewOut:
    """Owner only: replace the invite code. The old code stops working."""
    crew = _my_crew(session, user)
    if crew.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the crew owner can do that")
    crew.invite_code = _unique_code(session)
    crew.invite_expires_at = datetime.now(UTC) + INVITE_LIFETIME
    session.add(crew)
    session.commit()
    session.refresh(crew)
    return _crew_out(session, crew)


@router.post("/leave", status_code=204)
def leave_crew(user: CurrentUser, session: SessionDep) -> None:
    _my_crew(session, user)  # 404 if not in a crew
    remove_from_crew(session, user)


@router.delete("/members/{member_id}", response_model=CrewOut)
def remove_member(member_id: int, user: CurrentUser, session: SessionDep) -> CrewOut:
    """Owner only: remove someone from YOUR crew."""
    crew = _my_crew(session, user)
    if crew.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the crew owner can do that")
    if member_id == user.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Use leave to leave your own crew")
    membership = session.get(CrewMember, member_id)
    # Someone in another crew looks exactly like someone who doesn't exist.
    if membership is None or membership.crew_id != crew.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That person isn't in your crew")
    target = session.get(User, member_id)
    if target is not None:
        remove_from_crew(session, target)
    session.refresh(crew)
    return _crew_out(session, crew)


# --- demo mode -----------------------------------------------------------------


def seed_demo_crew(session: Session) -> None:
    """Demo story: Shelly Demo and Ana are already a crew; Vlad joins live on stage."""
    owner = session.exec(select(User).where(User.username == "demo_shelly")).first()
    ana = session.exec(select(User).where(User.username == "demo_ana")).first()
    if owner is None or ana is None or _membership(session, owner):
        return
    crew = Crew(
        name="Plaja Squad",
        owner_id=owner.id,  # type: ignore[arg-type]
        invite_code=_unique_code(session),
        invite_expires_at=datetime.now(UTC) + timedelta(days=365),
    )
    session.add(crew)
    session.flush()
    session.add(CrewMember(user_id=owner.id, crew_id=crew.id))  # type: ignore[arg-type]
    if not _membership(session, ana):
        session.add(CrewMember(user_id=ana.id, crew_id=crew.id))  # type: ignore[arg-type]
    session.commit()
