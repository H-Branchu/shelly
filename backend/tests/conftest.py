from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from shelly_backend.app import app
from shelly_backend.db import get_session


@pytest.fixture
def client() -> Iterator[TestClient]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)

    # StaticPool means every session shares one DBAPI connection, so a leaked
    # session finalised mid-test rolls back whatever another session just wrote.
    # Test helpers call next(...) on this generator and never exhaust it, so keep
    # the sessions alive and close them at teardown instead of letting the
    # garbage collector decide when a rollback lands.
    sessions: list[Session] = []

    def override() -> Iterator[Session]:
        with Session(engine) as session:
            sessions.append(session)
            yield session

    app.dependency_overrides[get_session] = override
    with TestClient(app) as c:
        yield c
    for session in sessions:
        session.close()
    sessions.clear()
    app.dependency_overrides.clear()
