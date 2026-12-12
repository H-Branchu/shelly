"""Crew alert buttons: one tap notifies the rest of your crew, nothing else."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlmodel import func, select

from shelly_backend import alerts as alerts_module
from shelly_backend import auth as auth_module
from shelly_backend import crews as crews_module
from shelly_backend.db import get_session
from shelly_backend.models import CrewAlert, Notification


@pytest.fixture(autouse=True)
def reset_rate_limits():
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    crews_module.failed_joins.reset()
    alerts_module.alert_limiter.reset()
    yield


def db(client):
    return next(client.app.dependency_overrides[get_session]())


def user(client, name):
    res = client.post(
        "/api/auth/signup",
        json={"username": name, "password": "beachplease", "is_16_or_older": True},
    )
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['token']}"}


def crew(client, owner, *others):
    res = client.post("/api/crew", json={"name": "Plaja Squad"}, headers=owner)
    assert res.status_code == 201, res.text
    code = res.json()["invite_code"]
    for h in others:
        assert client.post("/api/crew/join", json={"code": code}, headers=h).status_code == 200


def alert(client, h, kind="water", **extra):
    body = {"id": extra.pop("id", str(uuid.uuid4())), "kind": kind, **extra}
    return client.post("/api/alerts", json=body, headers=h)


def inbox(client, h, name):
    res = client.get(f"/api/notifications/{name}/pending", headers=h)
    assert res.status_code == 200, res.text
    return res.json()


@pytest.fixture
def squad(client):
    ana, ioana, radu = user(client, "ana"), user(client, "ioana"), user(client, "radu")
    crew(client, ana, ioana, radu)
    return ana, ioana, radu


# --- sending -----------------------------------------------------------------------


def test_requires_login(client):
    assert client.post("/api/alerts", json={"id": "abcdefgh1", "kind": "sos"}).status_code == 401


def test_notifies_everyone_else_in_the_crew(client, squad):
    ana, ioana, radu = squad
    res = alert(client, ana, "water")
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "sent" and res.json()["sent_to"] == 2

    for h, name in ((ioana, "ioana"), (radu, "radu")):
        [note] = inbox(client, h, name)
        assert note["title"] == "💧 ana needs water"
        assert "Bring ana some water." in note["body"] and "Adu-i apă lui ana." in note["body"]
    assert inbox(client, ana, "ana") == []  # not to yourself


@pytest.mark.parametrize("kind", ["sos", "water", "on_stage", "meet_up"])
def test_every_button_works(client, squad, kind):
    ana, ioana, _ = squad
    assert alert(client, ana, kind).json()["status"] == "sent"
    [note] = inbox(client, ioana, "ioana")
    assert note["title"] and note["body"]


def test_only_your_own_crew_hears_it(client, squad):
    ana, *_ = squad
    vlad, maria = user(client, "vlad"), user(client, "maria")
    crew(client, vlad, maria)
    alert(client, ana, "sos")
    assert inbox(client, maria, "maria") == []


def test_needs_a_crew(client):
    alone = user(client, "solo")
    assert alert(client, alone, "sos").status_code == 404


def test_crew_of_one_sends_to_nobody(client):
    ana = user(client, "ana")
    crew(client, ana)
    res = alert(client, ana, "sos").json()
    assert res["status"] == "sent" and res["sent_to"] == 0


@pytest.mark.parametrize(
    "body",
    [
        {"id": "abcdefgh1", "kind": "party"},
        {"id": "short", "kind": "sos"},
        {"id": "has spaces in it", "kind": "sos"},
        {"id": "abcdefgh1", "kind": "sos", "latitude": 91, "longitude": 0},
    ],
)
def test_rejects_bad_input(client, squad, body):
    ana, *_ = squad
    assert client.post("/api/alerts", json=body, headers=ana).status_code == 422


# --- location ----------------------------------------------------------------------


def test_sos_shares_location(client, squad):
    ana, ioana, _ = squad
    alert(client, ana, "sos", latitude=43.98765, longitude=28.63421, accuracy_m=12.4)
    [note] = inbox(client, ioana, "ioana")
    assert "https://maps.google.com/?q=43.98765,28.63421 (±12 m)" in note["body"]


def test_fresh_location_has_no_label(client, squad):
    ana, ioana, _ = squad
    now = datetime.now(UTC)
    alert(client, ana, "sos", latitude=43.9, longitude=28.6,
          pressed_at=now.isoformat(), located_at=(now - timedelta(seconds=30)).isoformat())
    [note] = inbox(client, ioana, "ioana")
    assert "Last known" not in note["body"] and "https://maps.google.com/?q=43.90000,28.60000" in note["body"]


def test_sos_with_last_known_location_says_how_old(client, squad):  # GPS failed, phone sent its last fix
    ana, ioana, _ = squad
    now = datetime.now(UTC)
    alert(client, ana, "sos", latitude=43.9, longitude=28.6,
          pressed_at=now.isoformat(), located_at=(now - timedelta(minutes=12)).isoformat())
    [note] = inbox(client, ioana, "ioana")
    assert "Last known location, 12 min before the SOS" in note["body"]
    assert "Ultima locație cunoscută, cu 12 min înainte de SOS" in note["body"]
    assert "https://maps.google.com/?q=43.90000,28.60000" in note["body"]


def test_location_time_after_the_tap_counts_as_fresh(client, squad):
    ana, ioana, _ = squad
    now = datetime.now(UTC)
    alert(client, ana, "sos", latitude=43.9, longitude=28.6,
          pressed_at=now.isoformat(), located_at=(now + timedelta(minutes=5)).isoformat())
    [note] = inbox(client, ioana, "ioana")
    assert "Last known" not in note["body"]


def test_sos_without_any_location_still_goes_out(client, squad):
    ana, ioana, _ = squad
    assert alert(client, ana, "sos").json()["status"] == "sent"
    [note] = inbox(client, ioana, "ioana")
    assert "maps" not in note["body"] and "needs help" in note["body"]


@pytest.mark.parametrize("kind", ["water", "on_stage", "meet_up"])
def test_other_buttons_never_share_location(client, squad, kind):
    ana, ioana, _ = squad
    alert(client, ana, kind, latitude=43.9, longitude=28.6)
    [note] = inbox(client, ioana, "ioana")
    assert "maps" not in note["body"]


def test_meet_up_message(client, squad):
    ana, ioana, _ = squad
    alert(client, ana, "meet_up")
    [note] = inbox(client, ioana, "ioana")
    assert note["title"] == "📍 Meet at our spot · ana"
    assert "ana: meet at our spot!" in note["body"] and "ne vedem la locul nostru!" in note["body"]


def test_location_is_not_stored(client, squad):
    ana, *_ = squad
    alert(client, ana, "sos", latitude=43.9, longitude=28.6)
    assert not hasattr(db(client).exec(select(CrewAlert)).one(), "latitude")


# --- bad signal ----------------------------------------------------------------------


def test_retry_of_the_same_alert_is_sent_once(client, squad):
    ana, ioana, _ = squad
    first = alert(client, ana, "sos", id="retry-me-123").json()
    again = alert(client, ana, "sos", id="retry-me-123").json()
    assert again == first
    assert len(inbox(client, ioana, "ioana")) == 1


def test_someone_elses_alert_id_is_refused(client, squad):
    ana, ioana, _ = squad
    alert(client, ana, "sos", id="taken-id-123")
    assert alert(client, ioana, "water", id="taken-id-123").status_code == 409


def test_late_alert_says_so(client, squad):
    ana, ioana, _ = squad
    pressed = datetime.now(UTC) - timedelta(minutes=7)
    res = alert(client, ana, "water", pressed_at=pressed.isoformat()).json()
    assert res["status"] == "sent"
    [note] = inbox(client, ioana, "ioana")
    assert "Sent 7 min ago" in note["body"] and "Trimis acum 7 min" in note["body"]


def test_on_time_alert_has_no_late_note(client, squad):
    ana, ioana, _ = squad
    alert(client, ana, "water", pressed_at=datetime.now(UTC).isoformat())
    [note] = inbox(client, ioana, "ioana")
    assert "min ago" not in note["body"]


@pytest.mark.parametrize(
    ("kind", "minutes", "expected"),
    [("on_stage", 25, "expired"), ("on_stage", 15, "sent"), ("sos", 100, "sent"), ("sos", 130, "expired")],
)
def test_too_old_to_be_useful_is_dropped(client, squad, kind, minutes, expected):
    ana, ioana, _ = squad
    pressed = datetime.now(UTC) - timedelta(minutes=minutes)
    res = alert(client, ana, kind, pressed_at=pressed.isoformat()).json()
    assert res["status"] == expected
    assert len(inbox(client, ioana, "ioana")) == (1 if expected == "sent" else 0)


def test_future_timestamp_is_treated_as_now(client, squad):
    ana, *_ = squad
    future = datetime.now(UTC) + timedelta(hours=3)
    res = alert(client, ana, "water", pressed_at=future.isoformat()).json()
    assert res["status"] == "sent"
    assert datetime.fromisoformat(res["pressed_at"]) <= datetime.now(UTC)


# --- spam ----------------------------------------------------------------------------


def test_double_tap_buzzes_the_crew_once(client, squad):
    ana, ioana, _ = squad
    assert alert(client, ana, "water").json()["status"] == "sent"
    second = alert(client, ana, "water").json()
    assert second["status"] == "duplicate" and second["sent_to"] == 0
    assert alert(client, ana, "meet_up").json()["status"] == "sent"  # other buttons still work
    assert len(inbox(client, ioana, "ioana")) == 2


def test_rate_limited(client, squad):
    ana, *_ = squad
    alerts_module.alert_limiter.max_events = 3
    try:
        kinds = ["sos", "water", "on_stage"]
        for kind in kinds:
            assert alert(client, ana, kind).status_code == 200
        assert alert(client, ana, "meet_up").status_code == 429
    finally:
        alerts_module.alert_limiter.max_events = 20


# --- account deletion ----------------------------------------------------------------


def test_deleting_account_deletes_your_alerts(client, squad):
    ana, ioana, _ = squad
    alert(client, ana, "sos")
    alert(client, ioana, "water")
    res = client.post("/api/auth/delete-account", json={"password": "beachplease"}, headers=ana)
    assert res.status_code == 204, res.text
    session = db(client)
    assert session.exec(select(func.count()).select_from(CrewAlert)).one() == 1
    assert session.exec(
        select(func.count()).select_from(Notification).where(Notification.client_id == "ana")
    ).one() == 0
