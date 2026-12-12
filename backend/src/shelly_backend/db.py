import os
import sqlite3
from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import event, inspect
from sqlalchemy.engine import Engine
from sqlmodel import Session, SQLModel, create_engine

from .migrations import migrate

DEFAULT_DB_PATH = Path(__file__).resolve().parents[2] / "shelly.db"
DB_PATH = Path(os.environ.get("SHELLY_DB_PATH", DEFAULT_DB_PATH))

engine = create_engine(
    f"sqlite:///{DB_PATH}",
    connect_args={"check_same_thread": False},
)


# SQLite ignores declared foreign keys unless this pragma is on for EVERY
# connection. Without it the crew tables' foreign keys are decorative: a join
# racing a disband could leave membership rows pointing at a deleted crew.
@event.listens_for(Engine, "connect")
def _sqlite_foreign_keys(dbapi_connection: object, _: object) -> None:
    if isinstance(dbapi_connection, sqlite3.Connection):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


def init_db(target: Engine = engine) -> None:
    """Create missing tables, then migrate older databases to the current schema."""
    fresh = not inspect(target).get_table_names()
    SQLModel.metadata.create_all(target)
    migrate(target, fresh=fresh)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
