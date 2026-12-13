from pathlib import Path

import pytest
from sqlalchemy import Engine, inspect, text
from sqlmodel import create_engine

from shelly_backend.db import init_db
from shelly_backend.migrations import LATEST_VERSION, MIGRATIONS, get_version

# `user` as it was before avatar_url existed.
OLD_USER_TABLE = """
CREATE TABLE user (
    id INTEGER NOT NULL,
    username VARCHAR NOT NULL,
    display_name VARCHAR NOT NULL,
    password_hash VARCHAR NOT NULL,
    is_demo BOOLEAN NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id)
)
"""


@pytest.fixture
def engine(tmp_path: Path) -> Engine:
    return create_engine(f"sqlite:///{tmp_path / 'test.db'}")


def user_columns(engine: Engine) -> set[str]:
    return {c["name"] for c in inspect(engine).get_columns("user")}


def version(engine: Engine) -> int:
    with engine.connect() as conn:
        return get_version(conn)


def make_old_database(engine: Engine) -> None:
    with engine.begin() as conn:
        conn.execute(text(OLD_USER_TABLE))
        conn.execute(
            text(
                "INSERT INTO user (username, display_name, password_hash, is_demo, created_at) "
                "VALUES ('ana', 'Ana', 'x', 0, '2026-01-01 00:00:00')"
            )
        )


def test_versions_are_contiguous_from_one() -> None:
    assert [m.version for m in MIGRATIONS] == list(range(1, len(MIGRATIONS) + 1))


def test_fresh_database_is_stamped_latest(engine: Engine) -> None:
    init_db(engine)
    assert "avatar_url" in user_columns(engine)
    assert version(engine) == LATEST_VERSION


def test_old_database_gets_new_column_and_keeps_data(engine: Engine) -> None:
    make_old_database(engine)
    assert "avatar_url" not in user_columns(engine)
    assert version(engine) == 0

    init_db(engine)

    assert "avatar_url" in user_columns(engine)
    assert version(engine) == LATEST_VERSION
    with engine.connect() as conn:
        row = conn.execute(text("SELECT username, avatar_url FROM user")).one()
    assert row.username == "ana"
    # Migration 2 hands every picture-less account a random default.
    assert row.avatar_url.startswith("https://api.dicebear.com/")


def test_database_that_already_has_the_column_is_fine(engine: Engine) -> None:
    # Created by create_all after the column existed, but before versioning did.
    make_old_database(engine)
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE user ADD COLUMN avatar_url VARCHAR"))
    assert version(engine) == 0

    init_db(engine)

    assert version(engine) == LATEST_VERSION


def test_running_twice_is_a_no_op(engine: Engine) -> None:
    make_old_database(engine)
    init_db(engine)
    init_db(engine)
    assert version(engine) == LATEST_VERSION
    assert "avatar_url" in user_columns(engine)


def test_database_newer_than_the_code_still_boots(engine: Engine) -> None:
    init_db(engine)
    with engine.begin() as conn:
        conn.execute(text(f"PRAGMA user_version = {LATEST_VERSION + 5}"))

    init_db(engine)

    assert version(engine) == LATEST_VERSION + 5


def test_backfill_keeps_chosen_avatars_and_is_stable(engine: Engine) -> None:
    make_old_database(engine)
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE user ADD COLUMN avatar_url VARCHAR"))
        conn.execute(
            text(
                "INSERT INTO user (username, display_name, password_hash, is_demo, created_at, avatar_url) "
                "VALUES ('vlad', 'Vlad', 'x', 0, '2026-01-01 00:00:00', 'https://api.dicebear.com/9.x/thumbs/svg?seed=mine')"
            )
        )
        conn.execute(text("PRAGMA user_version = 1"))

    init_db(engine)
    with engine.connect() as conn:
        rows = dict(conn.execute(text("SELECT username, avatar_url FROM user")).all())
    assert rows["vlad"] == "https://api.dicebear.com/9.x/thumbs/svg?seed=mine"
    assert rows["ana"].startswith("https://api.dicebear.com/")

    init_db(engine)
    with engine.connect() as conn:
        again = dict(conn.execute(text("SELECT username, avatar_url FROM user")).all())
    assert again == rows


# avatarvitals as it was before Shelly knew about sleep and drink counts.
OLD_AVATAR_VITALS_TABLE = """
CREATE TABLE avatarvitals (
    user_id INTEGER NOT NULL,
    uv_index FLOAT NOT NULL,
    uv_exposure_minutes INTEGER NOT NULL,
    in_shade BOOLEAN NOT NULL,
    water_purchases INTEGER NOT NULL,
    minutes_since_last_water INTEGER NOT NULL,
    food_recent INTEGER NOT NULL,
    energy_at_ms INTEGER,
    alcohol_at_ms INTEGER,
    updated_at DATETIME NOT NULL,
    PRIMARY KEY (user_id)
)
"""


def test_crew_vitals_get_sleep_and_drink_count(engine: Engine) -> None:
    make_old_database(engine)
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE user ADD COLUMN avatar_url VARCHAR"))
        conn.execute(text(OLD_AVATAR_VITALS_TABLE))
        conn.execute(
            text(
                "INSERT INTO avatarvitals VALUES "
                "(1, 7, 20, 0, 3, 20, 1, NULL, NULL, '2026-01-01 00:00:00')"
            )
        )
        conn.execute(text("PRAGMA user_version = 2"))

    init_db(engine)

    columns = {c["name"] for c in inspect(engine).get_columns("avatarvitals")}
    assert {"alcohol_recent", "sleep_hours"} <= columns
    shelly_columns = {c["name"] for c in inspect(engine).get_columns("crewshelly")}
    assert {"alcohol_recent", "sleep_hours"} <= shelly_columns
    with engine.connect() as conn:
        row = conn.execute(text("SELECT water_purchases, alcohol_recent, sleep_hours FROM avatarvitals")).one()
    # Existing reports keep their numbers; the new ones mean "nothing yet".
    assert tuple(row) == (3, 0, None)
    assert version(engine) == LATEST_VERSION


def test_stats_and_pins_get_drink_and_food_columns(engine: Engine) -> None:
    make_old_database(engine)
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE user ADD COLUMN avatar_url VARCHAR"))
        conn.execute(
            text(
                "CREATE TABLE userstats (user_id INTEGER NOT NULL, steps INTEGER NOT NULL, "
                "sleep_hours FLOAT NOT NULL, water_ml INTEGER NOT NULL, updated_at DATETIME NOT NULL, "
                "PRIMARY KEY (user_id))"
            )
        )
        conn.execute(text("INSERT INTO userstats VALUES (1, 900, 6.5, 750, '2026-01-01 00:00:00')"))
        conn.execute(text("PRAGMA user_version = 3"))

    init_db(engine)

    columns = {c["name"] for c in inspect(engine).get_columns("userstats")}
    assert {"energy_drinks", "alcoholic_drinks", "alcohol_units", "food_items"} <= columns
    pin_columns = {c["name"] for c in inspect(engine).get_columns("useroverride")}
    assert {"energy_drinks", "alcoholic_drinks", "alcohol_units", "food_items"} <= pin_columns
    with engine.connect() as conn:
        row = conn.execute(text("SELECT steps, energy_drinks, alcohol_units FROM userstats")).one()
    assert tuple(row) == (900, 0, 0.0)
    assert version(engine) == LATEST_VERSION


def test_purchases_get_a_festival_time(engine: Engine) -> None:
    make_old_database(engine)
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE user ADD COLUMN avatar_url VARCHAR"))
        conn.execute(
            text(
                "CREATE TABLE purchase (id INTEGER NOT NULL, user_id INTEGER NOT NULL, kind VARCHAR NOT NULL, "
                "amount_ml INTEGER, source VARCHAR NOT NULL, delivered BOOLEAN NOT NULL, "
                "created_at DATETIME NOT NULL, PRIMARY KEY (id))"
            )
        )
        conn.execute(text("INSERT INTO purchase VALUES (1, 1, 'energy', 250, 'god', 1, '2026-01-01 00:00:00')"))
        conn.execute(text("PRAGMA user_version = 4"))

    init_db(engine)

    assert "festival_at_ms" in {c["name"] for c in inspect(engine).get_columns("purchase")}
    with engine.connect() as conn:
        assert conn.execute(text("SELECT festival_at_ms FROM purchase")).scalar_one() is None
    assert version(engine) == LATEST_VERSION
