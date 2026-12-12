from datetime import UTC, datetime

from sqlmodel import Field, SQLModel


class Greeting(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    message: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class GreetingCreate(SQLModel):
    name: str = Field(min_length=1, max_length=100)
