import pytest
from sqlmodel import select

from shelly_backend import auth as auth_module
from shelly_backend import god as god_module
from shelly_backend.db import get_session
from shelly_backend.models import Purchase, UserOverride

KEY = {"X-God-Key": "sesame"}


@pytest.fixture(autouse=True)
def god_key(monkeypatch):
    monkeypatch.setenv("SHELLY_GOD_KEY", "sesame")
    god_module.failed_god_keys.reset()
    auth_module.signups.reset()
    yield
    # Other test modules sign up too and do not reset this budget themselves.
    auth_module.signups.reset()
    god_module.failed_god_keys.reset()


def signup(client, username="shelly"):
    res = client.post(
        "/api/auth/signup",
        json={"username": username, "password": "beachplease", "is_16_or_older": True},
    )
    body = res.json()
    return body["user"]["id"], {"Authorization": f"Bearer {body['token']}"}


def test_panel_is_404_without_a_configured_key(client, monkeypatch):
    monkeypatch.delenv("SHELLY_GOD_KEY")
    assert client.get("/api/god/panel/users", headers=KEY).status_code == 404


def test_panel_needs_the_right_key(client):
    assert client.get("/api/god/panel/users").status_code == 401
    assert client.get("/api/god/panel/users", headers={"X-God-Key": "nope"}).status_code == 401
    assert client.get("/api/god/panel/users", headers=KEY).status_code == 200


def test_wrong_keys_never_lock_out_the_right_one(client):
    for _ in range(10):
        client.get("/api/god/panel/users", headers={"X-God-Key": "nope"})
    # Even from a blocked IP, the right key opens the panel (and clears the
    # budget), so a demo can never be interrupted by an earlier typo.
    assert client.get("/api/god/panel/users", headers=KEY).status_code == 200
    assert client.get("/api/god/panel/users", headers=KEY).status_code == 200


def test_wrong_keys_are_still_rate_limited(client):
    for _ in range(10):
        assert client.get("/api/god/panel/users", headers={"X-God-Key": "nope"}).status_code == 401
    assert client.get("/api/god/panel/users", headers={"X-God-Key": "nope"}).status_code == 429


def test_users_table_lists_everyone(client):
    uid, _ = signup(client)
    rows = client.get("/api/god/panel/users", headers=KEY).json()
    assert [r["user_id"] for r in rows] == [uid]
    assert rows[0]["pins"] == {}


def test_override_pins_stats_and_sticks_against_the_phone(client):
    uid, auth = signup(client)
    res = client.put(
        f"/api/god/panel/users/{uid}/override",
        json={"steps": 20000, "uv_index": 11, "in_shade": False},
        headers=KEY,
    )
    assert res.json() == {"steps": 20000, "uv_index": 11.0, "in_shade": False}
    assert client.get("/api/stats/me", headers=auth).json()["steps"] == 20000

    # The phone's own sync cannot overwrite a pinned field, but others still work.
    res = client.post("/api/stats", json={"steps": 5, "sleep_hours": 7}, headers=auth)
    assert res.json()["steps"] == 20000
    assert res.json()["sleep_hours"] == 7

    sync = client.get("/api/god/sync", headers=auth).json()
    assert sync["pins"]["uv_index"] == 11.0

    # Explicit null un-pins one field; the rest stay.
    client.put(f"/api/god/panel/users/{uid}/override", json={"steps": None}, headers=KEY)
    assert client.post("/api/stats", json={"steps": 5}, headers=auth).json()["steps"] == 5
    assert "uv_index" in client.get("/api/god/sync", headers=auth).json()["pins"]

    client.delete(f"/api/god/panel/users/{uid}/override", headers=KEY)
    assert client.get("/api/god/sync", headers=auth).json()["pins"] == {}


def test_purchases_keep_water_consistent_and_reach_the_phone_once(client):
    uid, auth = signup(client)
    p = client.post(
        f"/api/god/panel/users/{uid}/purchases", json={"kind": "water", "amount_ml": 500}, headers=KEY
    ).json()
    client.post(f"/api/god/panel/users/{uid}/purchases", json={"kind": "food"}, headers=KEY)
    assert client.get("/api/stats/me", headers=auth).json()["water_ml"] == 500

    pending = client.get("/api/god/sync", headers=auth).json()["purchases"]
    assert [x["kind"] for x in pending] == ["water", "food"]
    client.post("/api/god/sync/ack", json={"ids": [x["id"] for x in pending]}, headers=auth)
    assert client.get("/api/god/sync", headers=auth).json()["purchases"] == []

    assert client.delete(f"/api/god/panel/purchases/{p['id']}", headers=KEY).status_code == 204
    assert client.get("/api/stats/me", headers=auth).json()["water_ml"] == 0
    assert client.delete(f"/api/god/panel/purchases/{p['id']}", headers=KEY).status_code == 404


def test_purchase_kind_is_validated(client):
    uid, _ = signup(client)
    res = client.post(f"/api/god/panel/users/{uid}/purchases", json={"kind": "yacht"}, headers=KEY)
    assert res.status_code == 422


def test_moved_user_shows_up_on_the_crew_map_and_phone_cannot_move_back(client):
    uid, auth = signup(client)
    crew = client.post("/api/crew", json={"name": "Crew"}, headers=auth)
    assert crew.status_code in (200, 201)
    client.put(
        f"/api/god/panel/users/{uid}/location", json={"lat": 43.9637, "lon": 28.6412}, headers=KEY
    )
    locs = client.get("/api/crew/locations", headers=auth).json()
    assert (locs[0]["lat"], locs[0]["lon"]) == (43.9637, 28.6412)

    client.put("/api/location", json={"lat": 1.0, "lon": 2.0}, headers=auth)
    locs = client.get("/api/crew/locations", headers=auth).json()
    assert locs[0]["lat"] == 43.9637
    client.delete("/api/location", headers=auth)
    assert len(client.get("/api/crew/locations", headers=auth).json()) == 1


def test_clock_offset_and_set_to(client):
    _, auth = signup(client)
    res = client.put("/api/god/panel/clock", json={"offset_ms": 3_600_000}, headers=KEY)
    assert res.json() == {"offset_ms": 3_600_000, "version": 1}
    assert client.get("/api/god/sync", headers=auth).json()["clock_offset_ms"] == 3_600_000
    assert client.put("/api/god/panel/clock", json={}, headers=KEY).status_code == 422
    res = client.put("/api/god/panel/clock", json={"offset_ms": 0}, headers=KEY)
    assert res.json()["offset_ms"] == 0


def test_bulk_applies_to_every_selected_user(client):
    a, auth_a = signup(client, "aaa")
    b, auth_b = signup(client, "bbb")
    res = client.post(
        "/api/god/panel/bulk",
        json={
            "user_ids": [a, b, 9999],
            "override": {"crew_split_minutes": 45},
            "purchase": {"kind": "water"},
            "move": {"lat": 43.96, "lon": 28.64},
        },
        headers=KEY,
    )
    assert res.json() == {"users": 2}
    for auth in (auth_a, auth_b):
        sync = client.get("/api/god/sync", headers=auth).json()
        assert sync["pins"]["crew_split_minutes"] == 45
        assert len(sync["purchases"]) == 1
    client.post(
        "/api/god/panel/bulk",
        json={"user_ids": [a, b], "clear_override": True, "delete_purchases": True},
        headers=KEY,
    )
    sync = client.get("/api/god/sync", headers=auth_a).json()
    assert sync["pins"] == {} and sync["purchases"] == []


def test_sync_only_returns_the_callers_data(client):
    a, auth_a = signup(client, "aaa")
    _, auth_b = signup(client, "bbb")
    client.put(f"/api/god/panel/users/{a}/override", json={"steps": 9}, headers=KEY)
    assert client.get("/api/god/sync", headers=auth_b).json()["pins"] == {}
    assert client.get("/api/god/sync").status_code == 401


def test_deleting_an_account_removes_god_rows(client):
    uid, auth = signup(client)
    client.put(f"/api/god/panel/users/{uid}/override", json={"steps": 9}, headers=KEY)
    client.post(f"/api/god/panel/users/{uid}/purchases", json={"kind": "food"}, headers=KEY)
    res = client.post("/api/auth/delete-account", json={"password": "beachplease"}, headers=auth)
    assert res.status_code == 204
    session = next(client.app.dependency_overrides[get_session]())
    assert session.exec(select(UserOverride)).all() == []
    assert session.exec(select(Purchase)).all() == []


def test_purchases_move_the_drink_and_food_tallies_and_pins_follow(client):
    uid, auth = signup(client)
    client.put(f"/api/god/panel/users/{uid}/override", json={"alcoholic_drinks": 2}, headers=KEY)
    for kind in ("energy", "alcohol", "alcohol", "food"):
        client.post(f"/api/god/panel/users/{uid}/purchases", json={"kind": kind}, headers=KEY)
    me = client.get("/api/stats/me", headers=auth).json()
    assert (me["energy_drinks"], me["alcoholic_drinks"], me["food_items"]) == (1, 4, 1)
    assert me["alcohol_units"] == 2.8
    user = next(u for u in client.get("/api/god/panel/users", headers=KEY).json() if u["user_id"] == uid)
    assert user["pins"]["alcoholic_drinks"] == 4  # the pin follows, it does not hide the purchase

    purchases = client.get("/api/god/panel/purchases", headers=KEY).json()
    alcohol = next(p for p in purchases if p["kind"] == "alcohol")
    client.delete(f"/api/god/panel/purchases/{alcohol['id']}", headers=KEY)
    me = client.get("/api/stats/me", headers=auth).json()
    assert (me["alcoholic_drinks"], me["alcohol_units"]) == (3, 1.4)


def test_pinned_drink_stats_win_over_the_phone(client):
    uid, auth = signup(client)
    client.put(f"/api/god/panel/users/{uid}/override", json={"energy_drinks": 5}, headers=KEY)
    res = client.post("/api/stats", json={"energy_drinks": 1, "food_items": 2}, headers=auth)
    assert res.json()["energy_drinks"] == 5
    assert res.json()["food_items"] == 2
    user = client.get("/api/god/panel/users", headers=KEY).json()[0]
    assert user["energy_drinks"] == 5


def test_a_dragged_user_is_placed_even_without_a_previous_position(client):
    uid, auth = signup(client)
    client.post("/api/crew", json={"name": "Crew"}, headers=auth)
    assert client.get("/api/crew/locations", headers=auth).json() == []
    res = client.post(
        "/api/god/panel/bulk",
        json={"user_ids": [uid], "move": {"lat": 43.9637, "lon": 28.6412}},
        headers=KEY,
    )
    assert res.status_code == 200
    users = client.get("/api/god/panel/users", headers=KEY).json()
    assert (users[0]["lat"], users[0]["lon"]) == (43.9637, 28.6412)
    assert len(client.get("/api/crew/locations", headers=auth).json()) == 1
    assert client.get("/api/god/sync", headers=auth).json()["pins"]["lat"] == 43.9637


def test_moving_a_crew_apart_from_the_panel_starts_the_apart_timer(client):
    a_id, a = signup(client, "ana")
    b_id, b = signup(client, "bob")
    code = client.post("/api/crew", json={"name": "Crew"}, headers=a).json()["invite_code"]
    client.post("/api/crew/join", json={"code": code}, headers=b)
    near = {"lat": 43.9634, "lon": 28.6414}
    far = {"lat": 43.9690, "lon": 28.6500}
    client.post("/api/god/panel/bulk", json={"user_ids": [a_id, b_id], "move": near}, headers=KEY)
    assert client.get("/api/crew/avatar", headers=a).json()["apart_since"] is None
    client.put(f"/api/god/panel/users/{b_id}/location", json=far, headers=KEY)
    assert client.get("/api/crew/avatar", headers=a).json()["apart_since"] is not None
