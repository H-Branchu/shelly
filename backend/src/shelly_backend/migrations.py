"""Schema migrations for the SQLite database.

`SQLModel.metadata.create_all` only creates missing *tables*; it never adds a
column to a table that already exists. So when a model gains a column, every
database created before that (dev laptops, production) breaks with
"no such column". Migrations fix that.

How it works:

- The schema version lives in SQLite's `PRAGMA user_version` (0 on a database
  from before this system existed).
- A brand-new database is built by `create_all` straight to the latest schema,
  so it is stamped with the latest version and no migration runs.
- An existing database runs every migration newer than its version, in order,
  at startup, and the version is bumped after each one.

Adding a column or changing a table:

1. Change the model in `models.py`.
2. Append a function to `MIGRATIONS` below with the next version number. Never
   edit or renumber one that has shipped.
3. Make it idempotent (check before you alter): a database can be left half way,
   because SQLite DDL is not reliably rolled back through the Python driver.

New *tables* need no migration; `create_all` adds them.
"""

import logging
from collections.abc import Callable
from typing import NamedTuple

from sqlalchemy import Connection, Engine, inspect, text

from .avatars import random_default_avatar

log = logging.getLogger("shelly.migrations")


class Migration(NamedTuple):
    version: int
    name: str
    apply: Callable[[Connection], None]


def add_column_if_missing(conn: Connection, table: str, column: str, ddl: str) -> None:
    """`ALTER TABLE <table> ADD COLUMN <column> <ddl>`, unless it's already there."""
    existing = {col["name"] for col in inspect(conn).get_columns(table)}
    if column not in existing:
        conn.execute(text(f'ALTER TABLE "{table}" ADD COLUMN "{column}" {ddl}'))


def _add_user_avatar_url(conn: Connection) -> None:
    add_column_if_missing(conn, "user", "avatar_url", "VARCHAR")


def _backfill_default_avatars(conn: Connection) -> None:
    # Accounts made before every user got a random picture. Only NULLs, so a
    # picture someone chose is never overwritten, and a rerun finds nothing.
    ids = conn.execute(text('SELECT id FROM "user" WHERE avatar_url IS NULL')).scalars().all()
    for user_id in ids:
        conn.execute(
            text('UPDATE "user" SET avatar_url = :url WHERE id = :id AND avatar_url IS NULL'),
            {"url": random_default_avatar(), "id": user_id},
        )


def _add_sleep_and_drink_count(conn: Connection) -> None:
    # Shelly gets sleepy from a short night and dizzy from a 3rd drink, so the
    # crew's shared inputs carry both.
    for table in ("avatarvitals", "crewshelly"):
        add_column_if_missing(conn, table, "alcohol_recent", "INTEGER NOT NULL DEFAULT 0")
        add_column_if_missing(conn, table, "sleep_hours", "FLOAT")


def _add_drink_and_food_stats(conn: Connection) -> None:
    # The realtime stats carry what the wristband sold today, and the god panel
    # can pin each number like it already pins steps, sleep and water.
    for table, nullable in (("userstats", False), ("useroverride", True)):
        for column, kind in (
            ("energy_drinks", "INTEGER"),
            ("alcoholic_drinks", "INTEGER"),
            ("alcohol_units", "FLOAT"),
            ("food_items", "INTEGER"),
        ):
            default = "" if nullable else " NOT NULL DEFAULT 0"
            add_column_if_missing(conn, table, column, f"{kind}{default}")


def _add_purchase_festival_time(conn: Connection) -> None:
    add_column_if_missing(conn, "purchase", "festival_at_ms", "BIGINT")


MIGRATIONS: list[Migration] = [
    Migration(1, "add user.avatar_url", _add_user_avatar_url),
    Migration(2, "backfill random default avatars", _backfill_default_avatars),
    Migration(3, "add sleep and drink count to crew vitals", _add_sleep_and_drink_count),
    Migration(4, "add drink and food tallies to stats and god pins", _add_drink_and_food_stats),
    Migration(5, "add festival time to purchases", _add_purchase_festival_time),
]

LATEST_VERSION = MIGRATIONS[-1].version


def get_version(conn: Connection) -> int:
    return int(conn.execute(text("PRAGMA user_version")).scalar_one())


def _set_version(conn: Connection, version: int) -> None:
    # PRAGMA can't take bound parameters; `version` is always an int we control.
    conn.execute(text(f"PRAGMA user_version = {int(version)}"))


def migrate(engine: Engine, *, fresh: bool) -> None:
    """Bring the database to `LATEST_VERSION`.

    `fresh` means the database had no tables before `create_all` ran, so it
    already has the latest schema and only needs stamping.
    """
    with engine.begin() as conn:
        current = get_version(conn)

        if fresh:
            _set_version(conn, LATEST_VERSION)
            return

        if current > LATEST_VERSION:
            # A rollback to older code on a newer database. The old code only
            # uses columns that still exist, so carry on rather than refuse to boot.
            log.warning(
                "database schema is v%s but this build only knows v%s",
                current,
                LATEST_VERSION,
            )
            return

        for migration in MIGRATIONS:
            if migration.version <= current:
                continue
            log.info("applying migration %s: %s", migration.version, migration.name)
            migration.apply(conn)
            _set_version(conn, migration.version)
