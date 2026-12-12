from datetime import UTC, datetime

import re

from pydantic import field_validator
from sqlmodel import Field, SQLModel

USERNAME_RE = re.compile(r"^[A-Za-z0-9_.]+$")


class Greeting(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    message: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class GreetingCreate(SQLModel):
    name: str = Field(min_length=1, max_length=100)


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    display_name: str
    password_hash: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class AuthToken(SQLModel, table=True):
    token: str = Field(primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    expires_at: datetime


class UserPublic(SQLModel):
    id: int
    username: str
    display_name: str


class SignupRequest(SQLModel):
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=6, max_length=128)
    display_name: str | None = Field(default=None, max_length=50)

    @field_validator("username")
    @classmethod
    def username_chars(cls, v: str) -> str:
        if not USERNAME_RE.match(v):
            raise ValueError("Use only letters, numbers, dots and underscores")
        return v


class LoginRequest(SQLModel):
    username: str = Field(min_length=1, max_length=30)
    password: str = Field(min_length=1, max_length=128)


class AuthResponse(SQLModel):
    token: str
    user: UserPublic
