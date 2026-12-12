from datetime import UTC, datetime, timedelta

import pytest
from sqlmodel import select

from shelly_backend import auth as auth_module
from shelly_backend.app import app
from shelly_backend.crews import DEMO_CREW
from shelly_backend.db import get_session
from shelly_backend.locations import LOCATION_TTL, _DEMO_POSITIONS
from shelly_backend.models import CrewMeetup, UserLocation


@pytest.fixture(autouse=True)
def reset_rate_limits():
    # Signup limits are per-process; without this a later module sees 429s
    # depending on how many accounts earlier tests created.
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    yield


def _signup(client, username: str, display_name: str | None = None) -> dict[str, str]:
    res = client.post(
        "/api/auth/signup",
        json={
            "username": username,
            "password": "password123",
            "display_name": display_name or username,
            "is_16_or_older": True,
        },
    )
    assert res.status_code == 201
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_crew_location_sharing_and_privacy(client):
    alice = _signup(client, "alice_map", "Alice")
    bob = _signup(client, "bob_map", "Bob")
    eve = _signup(client, "eve_map", "Eve")

    # Alice creates a crew and Bob joins; Eve is not in the crew.
    crew = client.post("/api/crew", json={"name": "Beach Squad"}, headers=alice)
    assert crew.status_code == 201
    code = crew.json()["invite_code"]
    assert client.post("/api/crew/join", json={"code": code}, headers=bob).status_code == 200

    # Alice and Bob publish positions; Eve publishes one too.
    r1 = client.put(
        "/api/location",
        json={"lat": 43.9546, "lon": 28.6344, "accuracy": 6.5},
        headers=alice,
    )
    assert r1.status_code == 200
    assert r1.json()["username"] == "alice_map"

    r2 = client.put(
        "/api/location",
        json={"lat": 43.9532, "lon": 28.6368, "accuracy": 10.0},
        headers=bob,
    )
    assert r2.status_code == 200

    assert (
        client.put(
            "/api/location",
            json={"lat": 43.955, "lon": 28.635},
            headers=eve,
        ).status_code
        == 200
    )

    # Alice sees Alice and Bob, never Eve.
    locs = client.get("/api/crew/locations", headers=alice).json()
    usernames = {item["username"] for item in locs}
    assert usernames == {"alice_map", "bob_map"}

    # Eve is not in a crew, so she sees nothing.
    assert client.get("/api/crew/locations", headers=eve).json() == []


def test_location_validation_and_gdpr_delete(client):
    alice = _signup(client, "gdpr_map", "GDPR User")
    assert (
        client.put("/api/location", json={"lat": 95.0, "lon": 28.6}, headers=alice).status_code
        == 422
    )

    res = client.put("/api/location", json={"lat": 43.954, "lon": 28.635}, headers=alice)
    assert res.status_code == 200
    user_id = res.json()["user_id"]

    # Deleting the account must also delete the UserLocation row.
    del_res = client.post(
        "/api/auth/delete-account",
        json={"password": "password123"},
        headers=alice,
    )
    assert del_res.status_code == 204

    session_gen = app.dependency_overrides[get_session]()
    session = next(session_gen)
    try:
        assert session.get(UserLocation, user_id) is None
    finally:
        session_gen.close()


def _session():
    gen = app.dependency_overrides[get_session]()
    return gen, next(gen)


def test_stop_sharing_deletes_location_and_is_idempotent(client):
    alice = _signup(client, "stopper_map", "Stopper")
    res = client.put("/api/location", json={"lat": 43.954, "lon": 28.635}, headers=alice)
    assert res.status_code == 200
    user_id = res.json()["user_id"]

    assert client.delete("/api/location", headers=alice).status_code == 204

    gen, session = _session()
    try:
        assert session.get(UserLocation, user_id) is None
    finally:
        gen.close()

    # Stopping twice is not an error.
    assert client.delete("/api/location", headers=alice).status_code == 204


def test_stale_locations_are_not_served(client):
    alice = _signup(client, "stale_alice", "Alice")
    bob = _signup(client, "stale_bob", "Bob")
    crew = client.post("/api/crew", json={"name": "Stale Squad"}, headers=alice)
    code = crew.json()["invite_code"]
    assert client.post("/api/crew/join", json={"code": code}, headers=bob).status_code == 200

    assert (
        client.put("/api/location", json={"lat": 43.964, "lon": 28.635}, headers=bob).status_code
        == 200
    )

    # Age Bob's row past the TTL: the crew must stop seeing a ghost dot.
    gen, session = _session()
    try:
        row = session.exec(select(UserLocation)).first()
        assert row is not None
        row.updated_at = datetime.now(UTC) - LOCATION_TTL - timedelta(minutes=1)
        session.add(row)
        session.commit()
    finally:
        gen.close()

    assert client.get("/api/crew/locations", headers=alice).json() == []


def test_demo_seed_uses_real_demo_usernames():
    """The seed positions must target accounts that crews.py actually creates."""
    assert set(_DEMO_POSITIONS) <= set(DEMO_CREW)


def test_crew_meetup_lifecycle_and_privacy(client):
    alice = _signup(client, "meetup_alice", "Alice")
    bob = _signup(client, "meetup_bob", "Bob")
    eve = _signup(client, "meetup_eve", "Eve")

    # Non-crew user cannot set or see a meetup.
    assert (
        client.put(
            "/api/crew/meetup",
            json={"label": "Main Stage", "lat": 43.9637, "lon": 28.6409},
            headers=eve,
        ).status_code
        == 404
    )
    assert client.get("/api/crew/meetup", headers=eve).json() is None

    crew = client.post("/api/crew", json={"name": "Meetup Squad"}, headers=alice)
    code = crew.json()["invite_code"]
    assert client.post("/api/crew/join", json={"code": code}, headers=bob).status_code == 200

    # Alice sets a meetup pin; Bob sees it, Eve does not.
    res = client.put(
        "/api/crew/meetup",
        json={
            "label": "Main Stage Water Bar",
            "note": "Left of sound booth",
            "lat": 43.9634,
            "lon": 28.6414,
        },
        headers=alice,
    )
    assert res.status_code == 200
    assert res.json()["set_by_name"] == "Alice"
    assert res.json()["label"] == "Main Stage Water Bar"

    bob_view = client.get("/api/crew/meetup", headers=bob).json()
    assert bob_view is not None
    assert bob_view["note"] == "Left of sound booth"
    assert client.get("/api/crew/meetup", headers=eve).json() is None

    # Blank labels are rejected.
    assert (
        client.put(
            "/api/crew/meetup",
            json={"label": "   ", "lat": 43.9634, "lon": 28.6414},
            headers=bob,
        ).status_code
        == 422
    )

    # Clearing removes the pin idempotently.
    assert client.delete("/api/crew/meetup", headers=bob).status_code == 204
    assert client.get("/api/crew/meetup", headers=alice).json() is None
    assert client.delete("/api/crew/meetup", headers=alice).status_code == 204


def test_crew_meetup_cleaned_on_disband_and_account_delete(client):
    alice = _signup(client, "meetup_owner", "Owner")
    bob = _signup(client, "meetup_member", "Member")
    crew = client.post("/api/crew", json={"name": "Disband Squad"}, headers=alice)
    code = crew.json()["invite_code"]
    assert client.post("/api/crew/join", json={"code": code}, headers=bob).status_code == 200

    assert (
        client.put(
            "/api/crew/meetup",
            json={"label": "Tram Stage", "lat": 43.9646, "lon": 28.6464},
            headers=bob,
        ).status_code
        == 200
    )

    # Deleting Bob's account cleans up the meetup pin he authored (GDPR).
    assert (
        client.post(
            "/api/auth/delete-account",
            json={"password": "password123"},
            headers=bob,
        ).status_code
        == 204
    )
    assert client.get("/api/crew/meetup", headers=alice).json() is None

    # Alice sets a new pin and disbands the crew: must succeed with PRAGMA foreign_keys=ON.
    assert (
        client.put(
            "/api/crew/meetup",
            json={"label": "Central Medical", "lat": 43.9642, "lon": 28.6428},
            headers=alice,
        ).status_code
        == 200
    )
    assert client.post("/api/crew/disband", headers=alice).status_code == 204

    gen, session = _session()
    try:
        assert session.exec(select(CrewMeetup)).all() == []
    finally:
        gen.close()
