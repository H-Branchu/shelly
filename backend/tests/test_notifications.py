from shelly_backend import send_notification_to_client
from shelly_backend.app import app
from shelly_backend.db import get_session


def test_send_and_poll_notifications(client):
    created = client.post(
        "/api/notifications",
        json={"client_id": "alice", "title": "Stage Alert", "body": "Main stage starts in 10m"},
    )
    assert created.status_code == 201
    data = created.json()
    assert data["client_id"] == "alice"
    assert data["title"] == "Stage Alert"
    assert data["body"] == "Main stage starts in 10m"
    assert data["delivered"] is False

    # Other clients don't receive Alice's notification
    assert client.get("/api/notifications/bob/pending").json() == []

    # Alice receives it once
    pending = client.get("/api/notifications/alice/pending").json()
    assert len(pending) == 1
    assert pending[0]["id"] == data["id"]
    assert pending[0]["delivered"] is True

    # Polling again returns empty
    assert client.get("/api/notifications/alice/pending").json() == []


def test_send_notification_to_client_function(client):
    session_gen = app.dependency_overrides[get_session]()
    session = next(session_gen)
    try:
        n = send_notification_to_client(session, "carol", "Hi Carol", "Meet at the beach")
        assert n.id is not None
        assert n.delivered is False
    finally:
        session_gen.close()

    pending = client.get("/api/notifications/carol/pending").json()
    assert len(pending) == 1
    assert pending[0]["title"] == "Hi Carol"
    assert pending[0]["body"] == "Meet at the beach"


def test_notification_validation(client):
    res = client.post(
        "/api/notifications",
        json={"client_id": "", "title": "Hello", "body": "World"},
    )
    assert res.status_code == 422
