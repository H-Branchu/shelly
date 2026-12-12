import pytest

from shelly_backend import auth as auth_module
from shelly_backend import stats as stats_module
from shelly_backend.db import get_session
from shelly_backend.models import StatsConsent, User, UserStats


@pytest.fixture(autouse=True)
def reset_rate_limits():
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    yield


def signup(client, username="shelly", password="beachplease", **extra):
    body = {"username": username, "password": password, "is_16_or_older": True, **extra}
    return client.post("/api/auth/signup", json=body)


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_stats_endpoints_require_login(client):
    assert client.get("/api/stats").status_code == 401
    assert client.get("/api/stats/me").status_code == 401
    assert client.get("/api/stats/consent").status_code == 401
    assert client.post("/api/stats", json={"steps": 1}).status_code == 401
    assert client.post("/api/stats/consent", json={"shared": True}).status_code == 401


def test_me_returns_zeros_for_a_new_user(client):
    token = signup(client).json()["token"]
    res = client.get("/api/stats/me", headers=auth(token))
    assert res.status_code == 200
    assert res.json()["steps"] == 0
    assert res.json()["sleep_hours"] == 0.0
    assert res.json()["water_ml"] == 0


def test_push_stats_upserts_only_the_fields_sent(client):
    token = signup(client).json()["token"]
    headers = auth(token)

    res = client.post("/api/stats", json={"steps": 500}, headers=headers)
    assert res.status_code == 200
    assert res.json()["steps"] == 500

    # A second sync with different data keeps the fields it didn't send.
    res = client.post("/api/stats", json={"sleep_hours": 6.5}, headers=headers)
    body = res.json()
    assert body["steps"] == 500
    assert body["sleep_hours"] == 6.5

    # And updates the field it does send.
    res = client.post("/api/stats", json={"steps": 900, "water_ml": 1500}, headers=headers)
    body = res.json()
    assert body["steps"] == 900
    assert body["sleep_hours"] == 6.5
    assert body["water_ml"] == 1500

    assert client.get("/api/stats/me", headers=headers).json()["steps"] == 900


def test_push_stats_validates_ranges(client):
    token = signup(client).json()["token"]
    headers = auth(token)
    assert client.post("/api/stats", json={"steps": -1}, headers=headers).status_code == 422
    assert client.post("/api/stats", json={"sleep_hours": 25}, headers=headers).status_code == 422
    assert client.post("/api/stats", json={"water_ml": -5}, headers=headers).status_code == 422


def test_consent_roundtrip(client):
    token = signup(client).json()["token"]
    headers = auth(token)
    assert client.get("/api/stats/consent", headers=headers).json() == {"shared": False}
    assert client.post("/api/stats/consent", json={"shared": True}, headers=headers).json() == {
        "shared": True
    }
    # It persists, and can be taken back.
    assert client.get("/api/stats/consent", headers=headers).json() == {"shared": True}
    assert client.post("/api/stats/consent", json={"shared": False}, headers=headers).json() == {
        "shared": False
    }


def test_table_shows_only_consented_users_most_steps_first(client):
    shelly = signup(client, username="shelly").json()["token"]
    ana = signup(client, username="ana").json()["token"]
    vlad = signup(client, username="vlad").json()["token"]

    client.post("/api/stats", json={"steps": 100}, headers=auth(shelly))
    client.post("/api/stats", json={"steps": 900}, headers=auth(ana))
    client.post("/api/stats", json={"steps": 500}, headers=auth(vlad))

    # Nobody has consented yet: the table is empty, privacy by default.
    assert client.get("/api/stats", headers=auth(shelly)).json() == []

    client.post("/api/stats/consent", json={"shared": True}, headers=auth(ana))
    rows = client.get("/api/stats", headers=auth(shelly)).json()
    assert [row["username"] for row in rows] == ["ana"]

    client.post("/api/stats/consent", json={"shared": True}, headers=auth(vlad))
    client.post("/api/stats/consent", json={"shared": True}, headers=auth(shelly))
    rows = client.get("/api/stats", headers=auth(shelly)).json()
    assert [row["username"] for row in rows] == ["ana", "vlad", "shelly"]
    assert rows[0]["display_name"] == "ana"
    assert rows[0]["updated_at"]


def test_table_includes_consented_users_without_synced_stats(client):
    shelly = signup(client, username="shelly").json()["token"]
    ana = signup(client, username="ana").json()["token"]
    client.post("/api/stats/consent", json={"shared": True}, headers=auth(ana))
    rows = client.get("/api/stats", headers=auth(shelly)).json()
    assert len(rows) == 1
    assert rows[0]["username"] == "ana"
    assert rows[0]["steps"] == 0


def test_consent_cannot_be_changed_for_another_user(client):
    shelly = signup(client, username="shelly").json()["token"]
    ana = signup(client, username="ana").json()["token"]
    ana_id = client.get("/api/auth/me", headers=auth(ana)).json()["id"]

    # A body-supplied user_id must never redirect the write: the token decides.
    client.post(
        "/api/stats/consent", json={"shared": True, "user_id": ana_id}, headers=auth(shelly)
    )
    assert client.get("/api/stats/consent", headers=auth(ana)).json() == {"shared": False}

    # Same for stats: Shelly's sync must not touch Ana's row.
    client.post("/api/stats", json={"steps": 1234, "user_id": ana_id}, headers=auth(shelly))
    assert client.get("/api/stats/me", headers=auth(ana)).json()["steps"] == 0
    assert client.get("/api/stats/me", headers=auth(shelly)).json()["steps"] == 1234


def test_delete_account_removes_stats_and_consent(client):
    token = signup(client).json()["token"]
    headers = auth(token)
    user_id = client.get("/api/auth/me", headers=headers).json()["id"]
    client.post("/api/stats", json={"steps": 42}, headers=headers)
    client.post("/api/stats/consent", json={"shared": True}, headers=headers)

    assert client.post("/api/auth/delete-account", json={"password": "beachplease"}, headers=headers).status_code == 204

    # Check the tables directly: reusing the same username gives a new user id,
    # so the endpoint assertions below alone would not catch an orphaned row.
    session = next(client.app.dependency_overrides[get_session]())
    assert session.get(UserStats, user_id) is None
    assert session.get(StatsConsent, user_id) is None

    # The username is free again and the new account starts with clean stats.
    fresh = signup(client).json()["token"]
    assert client.get("/api/stats/me", headers=auth(fresh)).json()["steps"] == 0
    assert client.get("/api/stats/consent", headers=auth(fresh)).json() == {"shared": False}
    assert client.get("/api/stats", headers=auth(fresh)).json() == []


def test_seed_demo_stats_is_idempotent(client):
    session = next(client.app.dependency_overrides[get_session]())
    auth_module.seed_demo_accounts(session)
    stats_module.seed_demo_stats(session)
    stats_module.seed_demo_stats(session)  # must not duplicate or overwrite

    token = signup(client).json()["token"]
    rows = client.get("/api/stats", headers=auth(token)).json()
    # Derive the expectation from the demo list itself, so growing
    # DEMO_ACCOUNTS never breaks this test.
    expected = sorted(username for username, _ in auth_module.DEMO_ACCOUNTS)
    assert sorted(row["username"] for row in rows) == expected
    assert all(row["steps"] > 0 for row in rows)