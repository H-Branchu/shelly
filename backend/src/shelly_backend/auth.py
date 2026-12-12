"""Login: sign up, log in, log out and "who am I", with bearer tokens.

Passwords are hashed with PBKDF2-SHA256 from the standard library, so no extra
dependency is needed. Each login creates a random token stored in the database;
the app sends it back as `Authorization: Bearer <token>`.
"""

import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlmodel import Session, select

from .db import get_session
from .models import AuthToken, AuthResponse, LoginRequest, SignupRequest, User, UserPublic

PBKDF2_ITERATIONS = 200_000
TOKEN_LIFETIME = timedelta(days=30)

SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/auth", tags=["auth"])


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
    """Dependency for any route that needs a logged-in user."""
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


@router.post("/signup", response_model=AuthResponse, status_code=201)
def signup(body: SignupRequest, session: SessionDep) -> AuthResponse:
    username = body.username.strip().lower()
    if session.exec(select(User).where(User.username == username)).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "That username is taken")
    user = User(
        username=username,
        display_name=(body.display_name or body.username).strip(),
        password_hash=hash_password(body.password),
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return _issue_token(session, user)


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, session: SessionDep) -> AuthResponse:
    username = body.username.strip().lower()
    user = session.exec(select(User).where(User.username == username)).first()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong username or password")
    return _issue_token(session, user)


@router.get("/me", response_model=UserPublic)
def me(user: CurrentUser) -> User:
    return user


@router.post("/logout", status_code=204)
def logout(
    session: SessionDep, authorization: Annotated[str | None, Header()] = None
) -> None:
    token = session.get(AuthToken, _bearer(authorization))
    if token is not None:
        session.delete(token)
        session.commit()
