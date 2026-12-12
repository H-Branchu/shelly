"""Crews: a group of friends at the festival who look after one shared Shelly.

Decisions:
- A user is in at most one crew (one avatar per person). Creating a crew makes
  you its owner. To join another crew you must leave yours first.
- Friends join with the crew's invite code (8 random characters, ~40 bits, valid
  7 days), typed in, or via an invite link / QR code that carries it.
  Everyone in the crew can share the code.
- Only the owner can: make a new code (kills the old one), remove members,
  rename the crew, and disband it.
- A crew holds at most MAX_CREW_SIZE people, enforced by the database (seats).
- Owner leaves: the longest-standing member becomes owner. Last person leaves:
  the crew is deleted. There is never a crew without an owner.
- Every route works on the CALLER's crew (from the login token). No route takes a
  crew id, so nobody can read or change a crew they're not in.
"""

import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, col, delete, select

from .auth import CurrentUser, RateLimiter, account_deletion_hooks
from .db import get_session
from .models import (
    Crew,
    CrewCreate,
    CrewJoin,
    CrewMeetup,
    CrewMember,
    CrewMemberOut,
    CrewOut,
    CrewProximity,
    CrewShelly,
    User,
)

MAX_CREW_SIZE = 8
INVITE_LIFETIME = timedelta(days=7)
# No 0/O or 1/I/L, so codes are easy to read out loud and type.
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 8
SEAT_RETRIES = 3

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/crew", tags=["crew"])

# Stops anyone from guessing invite codes: 10 wrong codes per user per 10 minutes.
failed_joins = RateLimiter(max_events=10, window_seconds=10 * 60)


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)  # SQLite drops the timezone


def new_invite_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def normalize_code(code: str) -> str:
    """Accept 'k7pq-m3xa', 'K7PQ M3XA', or a whole invite link '...?join=K7PQM3XA'."""
    if "join=" in code:
        code = code.split("join=", 1)[1].split("&", 1)[0]
    return "".join(ch for ch in code.upper() if ch.isalnum())


def _conflict(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, detail)


ALREADY_IN_CREW = "You're already in a crew. Leave it first to join another."
CREW_FULL = "That crew is full"
OWNER_ONLY = "Only the crew owner can do that"


def _membership(session: Session, user: User) -> CrewMember | None:
    return session.get(CrewMember, user.id)


def _members(session: Session, crew_id: int) -> list[CrewMember]:
    stmt = (
        select(CrewMember)
        .where(CrewMember.crew_id == crew_id)
        .order_by(col(CrewMember.joined_at), col(CrewMember.user_id))
    )
    return list(session.exec(stmt))


def _free_seat(session: Session, crew_id: int) -> int | None:
    taken = {m.seat for m in _members(session, crew_id)}
    return next((s for s in range(MAX_CREW_SIZE) if s not in taken), None)


def _crew_out(session: Session, crew: Crew) -> CrewOut:
    # Only what teammates need: names and roles. No health data, no location.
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
                avatar_url=u.avatar_url,
                is_owner=u.id == crew.owner_id,
                joined_at=_utc(m.joined_at),
            )
        )
    return CrewOut(
        id=crew.id,  # type: ignore[arg-type]
        name=crew.name,
        owner_id=crew.owner_id,
        invite_code=crew.invite_code,
        invite_expires_at=_utc(crew.invite_expires_at),
        max_size=MAX_CREW_SIZE,
        members=members,
    )


def _my_crew(session: Session, user: User) -> Crew:
    membership = _membership(session, user)
    crew = session.get(Crew, membership.crew_id) if membership else None
    if crew is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You're not in a crew")
    return crew


def _my_crew_as_owner(session: Session, user: User) -> Crew:
    crew = _my_crew(session, user)
    if crew.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, OWNER_ONLY)
    return crew


def _unique_code(session: Session) -> str:
    while True:
        code = new_invite_code()
        if session.exec(select(Crew).where(Crew.invite_code == code)).first() is None:
            return code


def _delete_crew_rows(session: Session, crew_id: int) -> None:
    """Rows that belong to a crew and must go before the crew itself (foreign keys)."""
    session.exec(delete(CrewMeetup).where(CrewMeetup.crew_id == crew_id))  # type: ignore[arg-type]
    session.exec(delete(CrewProximity).where(CrewProximity.crew_id == crew_id))  # type: ignore[arg-type]
    session.exec(delete(CrewShelly).where(CrewShelly.crew_id == crew_id))  # type: ignore[arg-type]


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
            _delete_crew_rows(session, crew.id)  # type: ignore[arg-type]
            session.delete(crew)
        elif crew.owner_id == user.id:
            crew.owner_id = remaining[0].user_id  # longest-standing member
            session.add(crew)
    session.commit()


# Deleting an account takes the user out of their crew first.
account_deletion_hooks.append(remove_from_crew)


def cleanup_orphans(session: Session) -> None:
    """Heal rows an older build could leave when a join raced a disband.

    With foreign keys enforced (db.py) new orphan memberships and empty crews
    are impossible. This cleans databases written before that: not just tidy,
    the rows could block crew creation, because SQLite reuses a freed crew id
    and (crew_id, seat) then collides with the orphan.
    """
    crew_ids = select(Crew.id)
    member_crew_ids = select(CrewMember.crew_id)
    session.exec(delete(CrewMember).where(col(CrewMember.crew_id).not_in(crew_ids)))  # type: ignore[arg-type]
    session.exec(delete(CrewMeetup).where(col(CrewMeetup.crew_id).not_in(member_crew_ids)))  # type: ignore[arg-type]
    session.exec(delete(CrewProximity).where(col(CrewProximity.crew_id).not_in(member_crew_ids)))  # type: ignore[arg-type]
    session.exec(delete(CrewShelly).where(col(CrewShelly.crew_id).not_in(member_crew_ids)))  # type: ignore[arg-type]
    session.exec(delete(Crew).where(col(Crew.id).not_in(member_crew_ids)))  # type: ignore[arg-type]
    session.commit()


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
        raise _conflict(ALREADY_IN_CREW)
    crew = Crew(
        name=body.name,
        owner_id=user.id,  # type: ignore[arg-type]
        invite_code=_unique_code(session),
        invite_expires_at=datetime.now(UTC) + INVITE_LIFETIME,
    )
    try:
        session.add(crew)
        session.flush()
        session.add(CrewMember(user_id=user.id, crew_id=crew.id, seat=0))  # type: ignore[arg-type]
        session.commit()
    except IntegrityError:
        # A second "create" raced this one (double tap): the database refused the
        # second membership and the whole transaction, crew included, is undone.
        session.rollback()
        raise _conflict(ALREADY_IN_CREW) from None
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
        raise _conflict(ALREADY_IN_CREW)
    code = normalize_code(body.code)
    crew = session.exec(select(Crew).where(Crew.invite_code == code)).first()
    if crew is None or _utc(crew.invite_expires_at) < datetime.now(UTC):
        failed_joins.hit(key)
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That invite code is wrong or expired")
    crew_id = crew.id
    for _ in range(SEAT_RETRIES):
        seat = _free_seat(session, crew_id)  # type: ignore[arg-type]
        if seat is None:
            raise _conflict(CREW_FULL)
        try:
            session.add(CrewMember(user_id=user.id, crew_id=crew_id, seat=seat))  # type: ignore[arg-type]
            session.commit()
            break
        except IntegrityError:
            # Someone else took that seat (or this user joined twice at once).
            session.rollback()
            if _membership(session, user):
                raise _conflict(ALREADY_IN_CREW) from None
            if session.get(Crew, crew_id) is None:
                # The crew was disbanded / emptied while this request was in
                # flight. Foreign keys stop the seat insert; the invite is gone.
                raise HTTPException(
                    status.HTTP_404_NOT_FOUND, "That invite code is wrong or expired"
                ) from None
    else:
        raise _conflict(CREW_FULL)
    crew = session.get(Crew, crew_id)
    if crew is None:
        # Same race, but the disband committed after our join: drop any seat we
        # got into the deleted crew so the caller isn't stuck with a ghost crew.
        membership = _membership(session, user)
        if membership is not None:
            session.delete(membership)
            session.commit()
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That invite code is wrong or expired")
    return _crew_out(session, crew)


@router.patch("", response_model=CrewOut)
def rename_crew(body: CrewCreate, user: CurrentUser, session: SessionDep) -> CrewOut:
    """Owner only."""
    crew = _my_crew_as_owner(session, user)
    crew.name = body.name
    session.add(crew)
    session.commit()
    session.refresh(crew)
    return _crew_out(session, crew)


@router.post("/invite", response_model=CrewOut)
def new_invite(user: CurrentUser, session: SessionDep) -> CrewOut:
    """Owner only: replace the invite code. The old code stops working."""
    crew = _my_crew_as_owner(session, user)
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


@router.post("/disband", status_code=204)
def disband_crew(user: CurrentUser, session: SessionDep) -> None:
    """Owner only: delete the crew; everyone is out and can start or join another."""
    crew = _my_crew_as_owner(session, user)
    _delete_crew_rows(session, crew.id)  # type: ignore[arg-type]
    session.exec(delete(CrewMember).where(CrewMember.crew_id == crew.id))  # type: ignore[arg-type]
    session.delete(crew)
    session.commit()


@router.delete("/members/{member_id}", response_model=CrewOut)
def remove_member(member_id: int, user: CurrentUser, session: SessionDep) -> CrewOut:
    """Owner only: remove someone from YOUR crew."""
    crew = _my_crew_as_owner(session, user)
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

DEMO_CREW = ["demo_shelly", "demo_ana", "demo_ioana", "demo_radu"]


def seed_demo_crew(session: Session) -> None:
    """Demo story: Shelly Demo, Ana, Ioana and Radu are a crew; Vlad joins live on stage."""
    users = [session.exec(select(User).where(User.username == n)).first() for n in DEMO_CREW]
    if any(u is None for u in users) or _membership(session, users[0]):  # type: ignore[arg-type]
        return
    owner = users[0]
    crew = Crew(
        name="Plaja Squad 🌊",
        owner_id=owner.id,  # type: ignore[union-attr]
        invite_code=_unique_code(session),
        invite_expires_at=datetime.now(UTC) + timedelta(days=365),
    )
    session.add(crew)
    session.flush()
    joined = datetime.now(UTC) - timedelta(hours=1)
    for seat, u in enumerate(users):
        if seat == 0 or not _membership(session, u):  # type: ignore[arg-type]
            session.add(
                CrewMember(
                    user_id=u.id,  # type: ignore[union-attr]
                    crew_id=crew.id,  # type: ignore[arg-type]
                    seat=seat,
                    joined_at=joined + timedelta(seconds=seat),
                )
            )
    session.commit()
