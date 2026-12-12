import pytest

from shelly_backend import auth as auth_module
from shelly_backend import send_notification_to_client
from shelly_backend.app import app
from shelly_backend.db import get_session

PASSWORD = "beachplease"


@pytest.fixture(autouse=True)
def reset_rate_limits():
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    yield


def signup(client, username: str) -> dict[str, str]:
    res = client.post(
        "/api/auth/signup",
        json={
            "username": username,
            "password": PASSWORD,
            "is_16_or_older": True,
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['token']}"}


def test_send_and_poll_notifications(client):
    alice = signup(client, "alice")
    signup(client, "bob")

    created = client.post(
        "/api/notifications",
        json={"client_id": "alice", "title": "Stage Alert", "body": "Main stage starts in 10m"},
        headers=alice,
    )
    assert created.status_code == 201
    data = created.json()
    assert data["client_id"] == "alice"
    assert data["title"] == "Stage Alert"
    assert data["body"] == "Main stage starts in 10m"
    assert data["delivered"] is False

    # Other clients don't receive Alice's notification
    bob = client.post("/api/auth/login", json={"username": "bob", "password": PASSWORD})
    assert bob.status_code == 200
    bob_headers = {"Authorization": f"Bearer {bob.json()['token']}"}
    assert client.get("/api/notifications/bob/pending", headers=bob_headers).json() == []

    # Alice receives it once
    pending = client.get("/api/notifications/alice/pending", headers=alice).json()
    assert len(pending) == 1
    assert pending[0]["id"] == data["id"]
    assert pending[0]["delivered"] is True

    # Polling again returns empty
    assert client.get("/api/notifications/alice/pending", headers=alice).json() == []


def test_notifications_require_login(client):
    assert client.post("/api/notifications", json={"client_id": "alice"}).status_code == 401
    assert client.get("/api/notifications/alice/pending").status_code == 401


def test_notifications_are_private_to_the_logged_in_user(client):
    alice = signup(client, "alice")
    signup(client, "bob")

    # Alice cannot spoof a notification on Bob's device...
    spoof = client.post(
        "/api/notifications",
        json={"client_id": "bob", "title": "Free drinks", "body": "Come to the bar"},
        headers=alice,
    )
    assert spoof.status_code == 403

    # ...and cannot drain Bob's queue.
    assert client.get("/api/notifications/bob/pending", headers=alice).status_code == 403


def test_send_notification_to_client_function(client):
    alice = signup(client, "alice")

    session_gen = app.dependency_overrides[get_session]()
    session = next(session_gen)
    try:
        n = send_notification_to_client(session, "alice", "Hi Alice", "Meet at the beach")
        assert n.id is not None
        assert n.delivered is False
    finally:
        session_gen.close()

    pending = client.get("/api/notifications/alice/pending", headers=alice).json()
    assert len(pending) == 1
    assert pending[0]["title"] == "Hi Alice"
    assert pending[0]["body"] == "Meet at the beach"


def test_notification_validation(client):
    alice = signup(client, "alice")

    res = client.post(
        "/api/notifications",
        json={"client_id": "", "title": "Hello", "body": "World"},
        headers=alice,
    )
    assert res.status_code == 422

    # Whitespace-only values are rejected rather than stored.
    res = client.post(
        "/api/notifications",
        json={"client_id": "   ", "title": "   ", "body": "   "},
        headers=alice,
    )
    assert res.status_code == 422

    res = client.post(
        "/api/notifications",
        json={"client_id": "alice", "title": "x" * 201, "body": "World"},
        headers=alice,
    )
    assert res.status_code == 422


def test_deleting_an_account_drops_its_notifications(client):
    alice = signup(client, "alice")

    session_gen = app.dependency_overrides[get_session]()
    session = next(session_gen)
    try:
        send_notification_to_client(session, "alice", "Old alert", "Should not leak")
    finally:
        session_gen.close()

    deleted = client.post(
        "/api/auth/delete-account", json={"password": PASSWORD}, headers=alice
    )
    assert deleted.status_code == 204

    # Someone signing up with the same username must not inherit the queue.
    alice_again = signup(client, "alice")
    assert client.get("/api/notifications/alice/pending", headers=alice_again).json() == []
