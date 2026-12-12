"""Login: sign up, log in, log out, "who am I" and delete account, with bearer tokens.

Passwords are hashed with PBKDF2-SHA256 from the standard library, so no extra
dependency is needed. Each login creates a random token stored in the database;
the app sends it back as `Authorization: Bearer <token>`. Tokens are long-lived
(30 days) on purpose: festival signal is bad, so the app must never be logged
out mid-festival because a refresh failed. Logout and account deletion revoke
them server-side. Logging in on a second device is allowed; each device gets
its own token.

Demo mode (for the pitch): set SHELLY_DEMO=1 on the backend. It seeds a few
demo accounts and enables one-tap login for those accounts only. Off by default.
"""

import hashlib
import hmac
import os
import secrets
import time
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from collections.abc import Callable
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, delete, select

from .avatars import random_default_avatar
from .db import get_session
from .models import (
    AuthResponse,
    AuthToken,
    DeleteAccountRequest,
    LoginRequest,
    Notification,
    SignupRequest,
    UpdateAvatarRequest,
    User,
    UserPublic,
)

PBKDF2_ITERATIONS = 600_000  # OWASP recommendation for PBKDF2-SHA256
TOKEN_LIFETIME = timedelta(days=30)

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/auth", tags=["auth"])


def demo_enabled() -> bool:
    return os.environ.get("SHELLY_DEMO") == "1"


# --- passwords ---------------------------------------------------------------


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, iterations, salt_hex, digest_hex = stored.split("$")
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode(), bytes.fromhex(salt_hex), int(iterations)
    )
    return hmac.compare_digest(digest.hex(), digest_hex)


# Checked when the username doesn't exist, so a wrong username takes as long as a
# wrong password and the response time doesn't reveal which usernames exist.
_DUMMY_HASH = hash_password(secrets.token_hex(16))


# --- rate limiting -------------------------------------------------------------
# In-memory, per process: enough for one backend on one VM. Festival wifi puts
# many people behind one IP, so failed logins are counted per username, not IP.


class RateLimiter:
    def __init__(self, max_events: int, window_seconds: float) -> None:
        self.max_events = max_events
        self.window = window_seconds
        self._events: dict[str, deque[float]] = defaultdict(deque)

    def _prune(self, key: str) -> deque[float]:
        events = self._events[key]
        cutoff = time.monotonic() - self.window
        while events and events[0] < cutoff:
            events.popleft()
        return events

    def blocked(self, key: str) -> bool:
        return len(self._prune(key)) >= self.max_events

    def hit(self, key: str) -> None:
        self._prune(key).append(time.monotonic())

    def reset(self, key: str | None = None) -> None:
        if key is None:
            self._events.clear()
        else:
            self._events.pop(key, None)


failed_logins = RateLimiter(max_events=10, window_seconds=5 * 60)
signups = RateLimiter(max_events=30, window_seconds=10 * 60)


def _too_many() -> HTTPException:
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts. Wait a few minutes and try again."
    )


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


# --- tokens --------------------------------------------------------------------


def _issue_token(session: Session, user: User) -> AuthResponse:
    token = AuthToken(
        token=secrets.token_urlsafe(32),
        user_id=user.id,  # type: ignore[arg-type]
        expires_at=datetime.now(UTC) + TOKEN_LIFETIME,
    )
    session.add(token)
    session.commit()
    return AuthResponse(token=token.token, user=UserPublic.model_validate(user))


def _bearer(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not logged in")
    return authorization.split(" ", 1)[1].strip()


def get_current_user(
    session: SessionDep, authorization: Annotated[str | None, Header()] = None
) -> User:
    """Dependency for any route that needs a logged-in user. Use `user: CurrentUser`."""
    token = session.get(AuthToken, _bearer(authorization))
    if token is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not logged in")
    expires_at = token.expires_at
    if expires_at.tzinfo is None:  # SQLite drops the timezone
        expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at < datetime.now(UTC):
        session.delete(token)
        session.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired, log in again")
    user = session.get(User, token.user_id)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not logged in")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


# --- routes --------------------------------------------------------------------


@router.post("/signup", response_model=AuthResponse, status_code=201)
def signup(body: SignupRequest, session: SessionDep, request: Request) -> AuthResponse:
    ip = _client_ip(request)
    if signups.blocked(ip):
        raise _too_many()
    signups.hit(ip)
    username = body.username.strip().lower()
    if session.exec(select(User).where(User.username == username)).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "That username is taken")
    user = User(
        username=username,
        display_name=(body.display_name or "").strip() or body.username.strip(),
        password_hash=hash_password(body.password),
        avatar_url=random_default_avatar(),
    )
    session.add(user)
    try:
        session.commit()
    except IntegrityError:
        # The pre-check above can lose a race with a concurrent signup for the
        # same username; the unique index is the source of truth.
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "That username is taken") from None
    session.refresh(user)
    return _issue_token(session, user)


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, session: SessionDep) -> AuthResponse:
    username = body.username.strip().lower()
    if failed_logins.blocked(username):
        raise _too_many()
    user = session.exec(select(User).where(User.username == username)).first()
    ok = verify_password(body.password, user.password_hash if user else _DUMMY_HASH)
    if user is None or not ok:
        failed_logins.hit(username)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong username or password")
    failed_logins.reset(username)
    return _issue_token(session, user)


@router.get("/me", response_model=UserPublic)
def me(user: CurrentUser) -> User:
    return user


@router.patch("/avatar", response_model=UserPublic)
def update_avatar(
    body: UpdateAvatarRequest,
    user: CurrentUser,
    session: SessionDep,
) -> User:
    user.avatar_url = body.avatar_url
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


@router.post("/logout", status_code=204)
def logout(
    session: SessionDep, authorization: Annotated[str | None, Header()] = None
) -> None:
    token = session.get(AuthToken, _bearer(authorization))
    if token is not None:
        session.delete(token)
        session.commit()


# Features that store per-user data register a cleanup function here; delete_account
# calls each one before removing the user. Signature: (session, user) -> None.
account_deletion_hooks: list[Callable[[Session, User], None]] = []


@router.post("/delete-account", status_code=204)
def delete_account(body: DeleteAccountRequest, user: CurrentUser, session: SessionDep) -> None:
    """Delete the account and everything tied to it (GDPR). Asks for the password again.

    Features that store per-user data add a cleanup function to account_deletion_hooks.
    """
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Wrong password")
    for hook in account_deletion_hooks:
        hook(session, user)
    session.exec(delete(AuthToken).where(AuthToken.user_id == user.id))  # type: ignore[arg-type]
    # Notifications are addressed by username; do not hand them to whoever
    # signs up with this username next.
    session.exec(delete(Notification).where(Notification.client_id == user.username))
    session.delete(user)
    session.commit()


# --- demo mode -----------------------------------------------------------------

DEMO_ACCOUNTS = [
    ("demo_shelly", "Shelly Demo"),
    ("demo_ana", "Ana"),
    ("demo_ioana", "Ioana"),
    ("demo_radu", "Radu"),
    ("demo_vlad", "Vlad"),
]


def seed_demo_accounts(session: Session) -> None:
    """Create the demo accounts if missing. They get random passwords, so nobody
    can log in to them with a password, only through demo login."""
    for username, display_name in DEMO_ACCOUNTS:
        if session.exec(select(User).where(User.username == username)).first() is None:
            session.add(
                User(
                    username=username,
                    display_name=display_name,
                    password_hash=hash_password(secrets.token_urlsafe(32)),
                    is_demo=True,
                    avatar_url=random_default_avatar(),
                )
            )
    session.commit()


@router.get("/demo", response_model=list[UserPublic])
def list_demo_accounts(session: SessionDep) -> list[User]:
    if not demo_enabled():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")
    return list(session.exec(select(User).where(User.is_demo == True)))  # noqa: E712


@router.post("/demo/{username}", response_model=AuthResponse)
def demo_login(username: str, session: SessionDep) -> AuthResponse:
    if not demo_enabled():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")
    user = session.exec(select(User).where(User.username == username.lower())).first()
    if user is None or not user.is_demo:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")
    return _issue_token(session, user)
