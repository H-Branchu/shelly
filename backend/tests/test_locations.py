from datetime import UTC, datetime, timedelta

from sqlmodel import select

from shelly_backend.app import app
from shelly_backend.crews import DEMO_CREW
from shelly_backend.db import get_session
from shelly_backend.locations import LOCATION_TTL, _DEMO_POSITIONS
from shelly_backend.models import UserLocation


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
