from datetime import UTC, datetime, timedelta

import pytest
from sqlmodel import select

from shelly_backend import auth as auth_module
from shelly_backend import crews as crews_module
from shelly_backend.crew_avatar import VITALS_TTL, average_vitals, seed_demo_vitals
from shelly_backend.db import get_session
from shelly_backend.locations import seed_demo_locations
from shelly_backend.models import AvatarVitals, CrewProximity, UserLocation
from shelly_backend.proximity import (
    APART_METERS,
    LOCATION_TTL,
    PROXIMITY_TTL,
    TOGETHER_METERS,
    haversine_m,
    max_spread_m,
    next_apart_since,
)

# Main Stage, and points east of it along the same latitude.
STAGE = (43.9637, 28.6412)
M_PER_DEG_LON = 80_150  # at 43.96° N


def east(meters: float) -> tuple[float, float]:
    return STAGE[0], STAGE[1] + meters / M_PER_DEG_LON


VITALS = {
    "uv_index": 8,
    "uv_exposure_minutes": 10,
    "in_shade": False,
    "water_purchases": 2,
    "minutes_since_last_water": 20,
    "food_recent": 0,
}


@pytest.fixture(autouse=True)
def reset_rate_limits():
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    yield


def _signup(client, username: str) -> dict[str, str]:
    res = client.post(
        "/api/auth/signup",
        json={
            "username": username,
            "password": "password123",
            "display_name": username,
            "is_16_or_older": True,
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['token']}"}


def _crew(client, *names: str) -> list[dict[str, str]]:
    headers = [_signup(client, n) for n in names]
    code = client.post("/api/crew", json={"name": "Squad"}, headers=headers[0]).json()["invite_code"]
    for h in headers[1:]:
        assert client.post("/api/crew/join", json={"code": code}, headers=h).status_code == 200
    return headers


def _at(client, headers, point: tuple[float, float]) -> None:
    res = client.put("/api/location", json={"lat": point[0], "lon": point[1]}, headers=headers)
    assert res.status_code == 200


def _session(client):
    gen = client.app.dependency_overrides[get_session]()
    return gen, next(gen)


def _rewind_timer(client, minutes: int) -> None:
    """Pretend the crew has been apart for `minutes` already."""
    gen, session = _session(client)
    try:
        row = session.exec(select(CrewProximity)).one()
        assert row.apart_since is not None
        row.apart_since = datetime.now(UTC) - timedelta(minutes=minutes)
        session.add(row)
        session.commit()
    finally:
        gen.close()


# --- pure helpers ------------------------------------------------------------------


def test_haversine_matches_the_test_grid():
    assert abs(haversine_m(*STAGE, *east(200)) - 200) < 2


def test_max_spread_needs_two_points():
    assert max_spread_m([]) is None
    assert max_spread_m([STAGE]) is None
    assert abs(max_spread_m([STAGE, east(50), east(180)]) - 180) <= 2  # type: ignore[operator]


def test_timer_hysteresis():
    now = datetime(2026, 7, 10, 18, 0, tzinfo=UTC)
    earlier = now - timedelta(minutes=12)
    # Together: no timer, and the band between the two lines doesn't start one.
    assert next_apart_since(None, TOGETHER_METERS - 1, now) is None
    assert next_apart_since(None, APART_METERS, now) is None
    # Crossing the apart line starts it.
    assert next_apart_since(None, APART_METERS + 1, now) == now
    # Inside the band it keeps running (GPS jitter must not reset it).
    assert next_apart_since(earlier, (APART_METERS + TOGETHER_METERS) // 2, now) == earlier
    # Only back under the together line stops it.
    assert next_apart_since(earlier, TOGETHER_METERS - 1, now) is None
    # Can't tell (fewer than two sharing) counts as together.
    assert next_apart_since(earlier, None, now) is None


def test_average_vitals_rules():
    rows = [
        AvatarVitals(user_id=1, uv_index=8, uv_exposure_minutes=60, in_shade=False, water_purchases=0,
                     minutes_since_last_water=120, food_recent=3, energy_at_ms=1_000),
        AvatarVitals(user_id=2, uv_index=6, uv_exposure_minutes=0, in_shade=True, water_purchases=4,
                     minutes_since_last_water=10, food_recent=0, energy_at_ms=5_000, alcohol_at_ms=7),
    ]
    out = average_vitals(rows)
    assert out is not None
    assert out.uv_index == 7
    assert out.uv_exposure_minutes == 30
    assert out.in_shade is True  # a tie goes to the shade
    assert out.water_purchases == 2
    assert out.minutes_since_last_water == 65
    assert out.energy_at_ms == 5_000  # the most recent drink, not an average time
    assert out.alcohol_at_ms == 7
    assert average_vitals([]) is None


def test_average_sleep_skips_unknown_and_drinks_average():
    def row(uid: int, sleep: float | None, drinks: int) -> AvatarVitals:
        return AvatarVitals(user_id=uid, sleep_hours=sleep, alcohol_recent=drinks)

    out = average_vitals([row(1, 3.0, 4), row(2, None, 2), row(3, 6.0, 0)])
    assert out is not None
    # A phone that can't tell isn't a night of zero sleep.
    assert out.sleep_hours == 4.5
    assert out.alcohol_recent == 2
    nobody_knows = average_vitals([row(1, None, 0)])
    assert nobody_knows is not None and nobody_knows.sleep_hours is None


# --- routes ------------------------------------------------------------------------


def test_needs_login_and_a_crew(client):
    assert client.get("/api/crew/avatar").status_code == 401
    solo = _signup(client, "solo_shell")
    assert client.get("/api/crew/avatar", headers=solo).status_code == 404
    # Reporting works without a crew, so joining one later starts warm.
    assert client.put("/api/crew/avatar/vitals", json=VITALS, headers=solo).status_code == 204


def test_vitals_are_validated(client):
    solo = _signup(client, "bad_vitals")
    bad = {**VITALS, "uv_index": 99}
    assert client.put("/api/crew/avatar/vitals", json=bad, headers=solo).status_code == 422


def test_shared_vitals_are_the_crew_average(client):
    ana, bob = _crew(client, "avg_ana", "avg_bob")
    # Nobody reported yet: no shared vitals, the phones keep their own.
    empty = client.get("/api/crew/avatar", headers=ana).json()
    assert empty["vitals"] is None
    assert empty["crew_size"] == 2

    client.put("/api/crew/avatar/vitals", json={**VITALS, "water_purchases": 0}, headers=ana)
    client.put("/api/crew/avatar/vitals", json={**VITALS, "water_purchases": 4}, headers=bob)
    a = client.get("/api/crew/avatar", headers=ana).json()
    b = client.get("/api/crew/avatar", headers=bob).json()
    assert a["vitals"] == b["vitals"]  # one Shelly for the whole crew
    assert a["vitals"]["water_purchases"] == 2
    assert a["members_reporting"] == 2


def test_stale_reports_drop_out_of_the_average(client):
    ana, bob = _crew(client, "stale_ana", "stale_bob")
    client.put("/api/crew/avatar/vitals", json={**VITALS, "food_recent": 0}, headers=ana)
    client.put("/api/crew/avatar/vitals", json={**VITALS, "food_recent": 4}, headers=bob)
    gen, session = _session(client)
    try:
        bob_id = client.get("/api/auth/me", headers=bob).json()["id"]
        row = session.get(AvatarVitals, bob_id)
        assert row is not None
        row.updated_at = datetime.now(UTC) - VITALS_TTL - timedelta(minutes=1)
        session.add(row)
        session.commit()
    finally:
        gen.close()
    out = client.get("/api/crew/avatar", headers=ana).json()
    assert out["members_reporting"] == 1
    assert out["vitals"]["food_recent"] == 0


def test_crew_apart_timer_from_live_locations(client):
    ana, bob = _crew(client, "prox_ana", "prox_bob")

    # One person sharing: can't tell, so together.
    _at(client, ana, STAGE)
    out = client.get("/api/crew/avatar", headers=ana).json()
    assert out["members_located"] == 1
    assert out["crew_split_minutes"] == 0 and out["apart_since"] is None

    # Close together.
    _at(client, bob, east(50))
    out = client.get("/api/crew/avatar", headers=ana).json()
    assert out["apart_since"] is None
    assert abs(out["spread_m"] - 50) <= 2

    # Bob wanders off: the timer starts, both phones see the same one.
    _at(client, bob, east(250))
    a = client.get("/api/crew/avatar", headers=ana).json()
    b = client.get("/api/crew/avatar", headers=bob).json()
    assert a["apart_since"] is not None and a["apart_since"] == b["apart_since"]

    # 40 minutes later Shelly is past the 30-minute line.
    _rewind_timer(client, 40)
    assert client.get("/api/crew/avatar", headers=bob).json()["crew_split_minutes"] >= 40

    # Drifting back into the band (between 100 and 150 m) doesn't reset it.
    _at(client, bob, east(120))
    assert client.get("/api/crew/avatar", headers=ana).json()["crew_split_minutes"] >= 40

    # Back together: the timer stops.
    _at(client, bob, east(30))
    out = client.get("/api/crew/avatar", headers=ana).json()
    assert out["crew_split_minutes"] == 0 and out["apart_since"] is None


def test_stopping_sharing_or_leaving_the_festival_never_counts_as_apart(client):
    ana, bob = _crew(client, "fair_ana", "fair_bob")
    _at(client, ana, STAGE)
    _at(client, bob, east(400))
    assert client.get("/api/crew/avatar", headers=ana).json()["apart_since"] is not None

    # Bob stops sharing: one position left, so the timer is off.
    assert client.delete("/api/location", headers=bob).status_code == 204
    assert client.get("/api/crew/avatar", headers=ana).json()["apart_since"] is None

    # Bob shares from home, far outside the festival: still not "apart".
    _at(client, bob, (44.4268, 26.1025))  # Bucharest
    out = client.get("/api/crew/avatar", headers=ana).json()
    assert out["apart_since"] is None and out["members_located"] == 1


def test_stale_locations_are_ignored(client):
    ana, bob = _crew(client, "ttl_ana", "ttl_bob")
    _at(client, ana, STAGE)
    _at(client, bob, east(400))
    gen, session = _session(client)
    try:
        bob_id = client.get("/api/auth/me", headers=bob).json()["id"]
        row = session.get(UserLocation, bob_id)
        assert row is not None
        row.updated_at = datetime.now(UTC) - LOCATION_TTL - timedelta(minutes=1)
        session.add(row)
        session.commit()
    finally:
        gen.close()
    out = client.get("/api/crew/avatar", headers=ana).json()
    assert out["apart_since"] is None and out["members_located"] == 1


def test_apart_timer_stops_on_a_stale_fix(client):
    """A phone that went offline must not keep the crew apart on an old fix.

    The map may still show it as "last seen" for an hour (LOCATION_TTL), but the
    timer needs a fix that still describes where someone is now.
    """
    ana, bob = _crew(client, "ghost_ana", "ghost_bob")
    _at(client, ana, STAGE)
    _at(client, bob, east(400))
    assert client.get("/api/crew/avatar", headers=ana).json()["apart_since"] is not None

    gen, session = _session(client)
    try:
        bob_id = client.get("/api/auth/me", headers=bob).json()["id"]
        row = session.get(UserLocation, bob_id)
        assert row is not None
        row.updated_at = datetime.now(UTC) - PROXIMITY_TTL - timedelta(minutes=1)
        session.add(row)
        session.commit()
    finally:
        gen.close()

    out = client.get("/api/crew/avatar", headers=ana).json()
    # Not enough live positions to tell: back to "together", and the timer is gone.
    assert out["apart_since"] is None and out["members_located"] == 1
    assert out["crew_split_minutes"] == 0


def test_another_crew_never_leaks_in(client):
    ana, bob = _crew(client, "iso_ana", "iso_bob")
    eve, = _crew(client, "iso_eve")
    client.put("/api/crew/avatar/vitals", json={**VITALS, "food_recent": 9}, headers=eve)
    _at(client, ana, STAGE)
    _at(client, eve, east(400))
    out = client.get("/api/crew/avatar", headers=ana).json()
    assert out["vitals"] is None
    assert out["crew_size"] == 2
    assert out["members_located"] == 1


def test_crew_totals_only_count_opted_in_members(client):
    ana, bob = _crew(client, "tot_ana", "tot_bob")
    client.post("/api/stats", json={"steps": 1_000, "water_ml": 500}, headers=ana)
    client.post("/api/stats", json={"steps": 9_000, "water_ml": 2_000}, headers=bob)

    none = client.get("/api/crew/avatar", headers=ana).json()["totals"]
    assert none == {"steps": 0, "water_ml": 0, "members_counted": 0}

    client.post("/api/stats/consent", json={"shared": True}, headers=ana)
    one = client.get("/api/crew/avatar", headers=bob).json()["totals"]
    assert one == {"steps": 1_000, "water_ml": 500, "members_counted": 1}

    client.post("/api/stats/consent", json={"shared": True}, headers=bob)
    both = client.get("/api/crew/avatar", headers=ana).json()["totals"]
    assert both == {"steps": 10_000, "water_ml": 2_500, "members_counted": 2}


def test_account_delete_and_disband_clean_up(client):
    ana, bob = _crew(client, "gdpr_ana", "gdpr_bob")
    bob_id = client.get("/api/auth/me", headers=bob).json()["id"]
    client.put("/api/crew/avatar/vitals", json=VITALS, headers=bob)
    _at(client, ana, STAGE)
    _at(client, bob, east(300))
    client.get("/api/crew/avatar", headers=ana)  # creates the proximity row

    assert (
        client.post("/api/auth/delete-account", json={"password": "password123"}, headers=bob).status_code
        == 204
    )
    gen, session = _session(client)
    try:
        assert session.get(AvatarVitals, bob_id) is None
    finally:
        gen.close()

    # Disbanding must succeed with foreign keys on, and take the timer with it.
    assert client.post("/api/crew/disband", headers=ana).status_code == 204
    gen, session = _session(client)
    try:
        assert session.exec(select(CrewProximity)).all() == []
    finally:
        gen.close()


def test_demo_crew_starts_together_with_shared_vitals(client, monkeypatch):
    monkeypatch.setenv("SHELLY_DEMO", "1")
    gen, session = _session(client)
    try:
        auth_module.seed_demo_accounts(session)
        crews_module.seed_demo_crew(session)
        seed_demo_locations(session)
        seed_demo_vitals(session)
        seed_demo_vitals(session)  # idempotent
        assert len(session.exec(select(AvatarVitals)).all()) == 3
    finally:
        gen.close()

    res = client.post("/api/auth/demo/demo_shelly")
    assert res.status_code == 200
    headers = {"Authorization": f"Bearer {res.json()['token']}"}
    out = client.get("/api/crew/avatar", headers=headers).json()
    assert out["members_reporting"] == 3
    assert out["spread_m"] is not None and out["spread_m"] < TOGETHER_METERS
    assert out["apart_since"] is None


# --- the server decides the crew's Shelly ----------------------------------------


def test_every_member_gets_the_same_state(client):
    ana, bob = _crew(client, "state_ana", "state_bob")
    assert client.get("/api/crew/avatar", headers=ana).json()["state"] is None

    client.put("/api/crew/avatar/vitals", json={**VITALS, "water_purchases": 4}, headers=ana)
    client.put("/api/crew/avatar/vitals", json={**VITALS, "water_purchases": 4}, headers=bob)
    a = client.get("/api/crew/avatar", headers=ana).json()["state"]
    b = client.get("/api/crew/avatar", headers=bob).json()["state"]
    assert a == b
    assert a["status_code"] == "thriving" and a["health_percent"] == 100

    # Bob stops drinking: the average goes dry for everyone at once.
    client.put(
        "/api/crew/avatar/vitals",
        json={**VITALS, "water_purchases": 0, "minutes_since_last_water": 200},
        headers=bob,
    )
    a = client.get("/api/crew/avatar", headers=ana).json()["state"]
    b = client.get("/api/crew/avatar", headers=bob).json()["state"]
    assert a == b
    assert a["status_code"] == "dehydrated" and "dehydrated" in a["conditions"]


def test_short_night_and_one_too_many_reach_the_crew(client):
    ana, bob = _crew(client, "night_ana", "night_bob")
    # A phone on an older build sends neither field: still accepted.
    client.put("/api/crew/avatar/vitals", json={**VITALS, "water_purchases": 4}, headers=ana)
    client.put(
        "/api/crew/avatar/vitals",
        json={**VITALS, "water_purchases": 4, "sleep_hours": 2.5},
        headers=bob,
    )
    state = client.get("/api/crew/avatar", headers=ana).json()["state"]
    assert state["status_code"] == "sleep_deprived" and state["base_state"] == "sleepy"

    bad = {**VITALS, "alcohol_recent": 500}
    assert client.put("/api/crew/avatar/vitals", json=bad, headers=ana).status_code == 422


def test_apart_timer_drives_the_shared_mood(client):
    ana, bob = _crew(client, "mood_ana", "mood_bob")
    for h in (ana, bob):
        client.put("/api/crew/avatar/vitals", json=VITALS, headers=h)
    _at(client, ana, STAGE)
    _at(client, bob, east(300))
    client.get("/api/crew/avatar", headers=ana)
    _rewind_timer(client, 45)
    state = client.get("/api/crew/avatar", headers=bob).json()["state"]
    assert state["status_code"] == "crew_split" and state["base_state"] == "sad"


def test_crew_shelly_keeps_its_stats_and_early_access_is_sticky(client):
    from shelly_backend.models import CrewShelly

    ana, bob = _crew(client, "sticky_ana", "sticky_bob")
    bad = {**VITALS, "uv_index": 10, "uv_exposure_minutes": 200, "water_purchases": 0}
    client.put("/api/crew/avatar/vitals", json=bad, headers=ana)
    client.put("/api/crew/avatar/vitals", json=bad, headers=bob)
    low = client.get("/api/crew/avatar", headers=ana).json()["state"]
    assert low["health_percent"] < 60 and low["early_ticket_eligible"] is False

    # The crew recovers, but early access stays lost (same rule as the phone).
    client.put("/api/crew/avatar/vitals", json={**VITALS, "water_purchases": 4}, headers=ana)
    client.put("/api/crew/avatar/vitals", json={**VITALS, "water_purchases": 4}, headers=bob)
    ok = client.get("/api/crew/avatar", headers=bob).json()["state"]
    assert ok["above_threshold"] is True and ok["early_ticket_eligible"] is False

    gen, session = _session(client)
    try:
        row = session.exec(select(CrewShelly)).one()
        assert row.ever_below_threshold is True
        assert row.water_purchases == 4 and row.members_reporting == 2
        assert row.status_code == ok["status_code"] and row.health_percent == ok["health_percent"]
    finally:
        gen.close()

    # Disband takes the crew's Shelly with it.
    assert client.post("/api/crew/disband", headers=ana).status_code == 204
    gen, session = _session(client)
    try:
        assert session.exec(select(CrewShelly)).all() == []
    finally:
        gen.close()


def test_god_split_pin_moves_the_whole_crew(client, monkeypatch):
    from shelly_backend import god as god_module

    monkeypatch.setenv("SHELLY_GOD_KEY", "sesame")
    god_module.failed_god_keys.reset()
    ana, bob = _crew(client, "pin_ana", "pin_bob")
    for h in (ana, bob):
        client.put("/api/crew/avatar/vitals", json=VITALS, headers=h)
    bob_id = client.get("/api/auth/me", headers=bob).json()["id"]
    res = client.put(
        f"/api/god/panel/users/{bob_id}/override",
        json={"crew_split_minutes": 50},
        headers={"X-God-Key": "sesame"},
    )
    assert res.status_code == 200
    a = client.get("/api/crew/avatar", headers=ana).json()
    assert a["crew_split_minutes"] == 50
    assert a["state"]["status_code"] == "crew_split"
