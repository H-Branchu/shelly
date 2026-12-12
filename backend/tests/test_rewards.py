"""Daily goals, sponsor codes and the story giveaway."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlmodel import select

from shelly_backend import auth as auth_module
from shelly_backend import crews as crews_module
from shelly_backend import rewards as rewards_module
from shelly_backend.db import get_session
from shelly_backend.models import CrewMember, HealthSample, RewardCode, StoryShare, User


@pytest.fixture(autouse=True)
def reset(monkeypatch):
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    crews_module.failed_joins.reset()
    monkeypatch.delenv("SHELLY_DEMO", raising=False)
    rewards_module.reset_demo_day()
    yield
    rewards_module.reset_demo_day()


def db(client):
    return next(client.app.dependency_overrides[get_session]())


def user(client, name):
    res = client.post(
        "/api/auth/signup",
        json={"username": name, "password": "beachplease", "is_16_or_older": True},
    )
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['token']}"}


def uid(client, name) -> int:
    u = db(client).exec(select(User).where(User.username == name)).one()
    assert u.id is not None
    return u.id


def crew(client, owner, *others):
    res = client.post("/api/crew", json={"name": "Plaja Squad"}, headers=owner)
    assert res.status_code == 201, res.text
    code = res.json()["invite_code"]
    for h in others:
        assert client.post("/api/crew/join", json={"code": code}, headers=h).status_code == 200


def festival_day(monkeypatch, day: int):
    """Set the festival dates so that right now is festival day `day`."""
    today = (datetime.now(UTC) - rewards_module.DAY_STARTS_AT_UTC).date()
    start = today - timedelta(days=day - 1)
    monkeypatch.setenv("SHELLY_FESTIVAL_START", start.isoformat())


def samples(client, name, day, *percents):
    s = db(client)
    for slot, p in enumerate(percents):
        s.add(HealthSample(user_id=uid(client, name), day=day, slot=slot, percent=p))
    s.commit()


def rewards(client, h):
    res = client.get("/api/rewards", headers=h)
    assert res.status_code == 200, res.text
    return res.json()


def joined_long_ago(client):
    """The crew formed weeks before the festival, as most do."""
    s = db(client)
    for m in s.exec(select(CrewMember)).all():
        m.joined_at = datetime.now(UTC) - timedelta(days=60)
        s.add(m)
    s.commit()


@pytest.fixture
def squad(client):
    ana, ioana, radu = user(client, "ana"), user(client, "ioana"), user(client, "radu")
    crew(client, ana, ioana, radu)
    joined_long_ago(client)
    return ana, ioana, radu


# --- the calendar ----------------------------------------------------------------


def test_before_the_festival_everything_is_upcoming(client, squad, monkeypatch):
    festival_day(monkeypatch, -3)
    ana, _, _ = squad
    r = rewards(client, ana)
    assert r["current_day"] == 0
    assert [d["status"] for d in r["days"]] == ["upcoming"] * 5
    assert r["codes"] == []


def test_goals_get_harder_each_day(client, squad, monkeypatch):
    festival_day(monkeypatch, 1)
    r = rewards(client, squad[0])
    assert [d["goal"] for d in r["days"]] == [50, 65, 70, 75, 75]
    assert [d["reward"] for d in r["days"]] == [
        "water_free",
        "food_15",
        "ridr_20",
        "food_30",
        "food_30",
    ]
    assert [d["status"] for d in r["days"]] == ["today"] + ["upcoming"] * 4


def test_the_festival_day_starts_at_eight_in_the_morning(monkeypatch):
    monkeypatch.setenv("SHELLY_FESTIVAL_START", "2027-07-07")
    # 07:59 Romanian time (UTC+3) on the second date is still day 1: the night counts.
    assert rewards_module.current_day(datetime(2027, 7, 8, 4, 59, tzinfo=UTC)) == 1
    assert rewards_module.current_day(datetime(2027, 7, 8, 5, 0, tzinfo=UTC)) == 2
    assert rewards_module.current_day(datetime(2027, 7, 7, 4, 59, tzinfo=UTC)) == 0
    assert rewards_module.current_day(datetime(2027, 7, 12, 5, 0, tzinfo=UTC)) == 6


# --- health reports ------------------------------------------------------------


def test_reporting_health_during_the_festival(client, squad, monkeypatch):
    festival_day(monkeypatch, 1)
    ana, _, _ = squad
    assert client.post("/api/rewards/health", json={"percent": 80}, headers=ana).status_code == 204
    # Again within a few minutes: same window, latest value kept, not a second sample.
    assert client.post("/api/rewards/health", json={"percent": 60}, headers=ana).status_code == 204
    rows = db(client).exec(select(HealthSample)).all()
    assert [(r.day, r.percent) for r in rows] == [(1, 60)]
    today = rewards(client, ana)["days"][0]
    assert today["average"] == 60 and today["samples"] == 1


def test_health_outside_the_festival_is_ignored(client, squad, monkeypatch):
    festival_day(monkeypatch, -1)
    assert client.post("/api/rewards/health", json={"percent": 80}, headers=squad[0]).status_code == 204
    assert db(client).exec(select(HealthSample)).all() == []


@pytest.mark.parametrize("percent", [-1, 101, "lots"])
def test_health_must_be_a_percentage(client, squad, monkeypatch, percent):
    festival_day(monkeypatch, 1)
    res = client.post("/api/rewards/health", json={"percent": percent}, headers=squad[0])
    assert res.status_code == 422


def test_rewards_need_an_account(client):
    assert client.get("/api/rewards").status_code == 401
    assert client.post("/api/rewards/health", json={"percent": 50}).status_code == 401
    assert client.post("/api/rewards/story").status_code == 401


# --- judging a day -------------------------------------------------------------


def test_a_good_day_gives_everyone_a_code(client, squad, monkeypatch):
    festival_day(monkeypatch, 2)
    ana, ioana, radu = squad
    samples(client, "ana", 1, 70, 60, 55)
    samples(client, "ioana", 1, 50, 52)
    r = rewards(client, ana)
    day1 = r["days"][0]
    assert day1["status"] == "won"
    assert day1["average"] == pytest.approx((61.67 + 51) / 2, abs=0.1)
    assert len(r["codes"]) == 1
    code = r["codes"][0]
    assert code["day"] == 1 and code["reward"] == "water_free"
    assert code["code"].startswith("DEMO-WATER-")
    # Radu never opened the app that day, but the crew made it: Radu gets one too.
    radu_codes = rewards(client, radu)["codes"]
    assert len(radu_codes) == 1 and radu_codes[0]["code"] != code["code"]
    # Asking again doesn't hand out another code.
    assert rewards(client, ana)["codes"] == [code]
    assert len(db(client).exec(select(RewardCode)).all()) == 2


def test_a_day_below_the_goal_is_missed(client, squad, monkeypatch):
    festival_day(monkeypatch, 3)
    ana, _, _ = squad
    samples(client, "ana", 2, 70, 60, 60)  # 63.3 < 65
    r = rewards(client, ana)
    assert r["days"][1]["status"] == "missed"
    assert r["codes"] == []


def test_exactly_the_goal_is_enough(client, squad, monkeypatch):
    festival_day(monkeypatch, 4)
    samples(client, "ana", 3, 70, 70, 70)
    assert rewards(client, squad[0])["days"][2]["status"] == "won"


def test_a_day_with_almost_no_data_is_missed(client, squad, monkeypatch):
    festival_day(monkeypatch, 2)
    samples(client, "ana", 1, 100, 100)  # two samples: under 15 minutes of the app open
    assert rewards(client, squad[0])["days"][0]["status"] == "missed"


def test_one_member_who_never_closes_the_app_does_not_outweigh_the_rest(client, squad, monkeypatch):
    festival_day(monkeypatch, 2)
    samples(client, "ana", 1, *([100] * 20))
    samples(client, "ioana", 1, 10, 10, 10)
    day1 = rewards(client, squad[0])["days"][0]
    # Per person first: (100 + 10) / 2, not 2030 / 23.
    assert day1["average"] == 55
    assert day1["status"] == "won"


def test_other_crews_do_not_count(client, squad, monkeypatch):
    festival_day(monkeypatch, 2)
    vlad = user(client, "vlad")
    crew(client, vlad)
    samples(client, "vlad", 1, 10, 10, 10)
    samples(client, "ana", 1, 80, 80, 80)
    assert rewards(client, squad[0])["days"][0]["average"] == 80
    assert rewards(client, vlad)["days"][0]["status"] == "missed"


def test_joining_after_the_day_ended_does_not_earn_its_code(client, squad, monkeypatch):
    festival_day(monkeypatch, 3)
    ana, _, _ = squad
    vlad = user(client, "vlad")
    code = client.get("/api/crew", headers=ana).json()["invite_code"]
    assert client.post("/api/crew/join", json={"code": code}, headers=vlad).status_code == 200
    s = db(client)
    vlad_member = s.exec(select(CrewMember).where(CrewMember.user_id == uid(client, "vlad"))).one()
    # Ana and the others were there on day 1; Vlad joined this morning (day 3).
    vlad_member.joined_at = rewards_module.day_start(3) + timedelta(hours=1)
    s.add(vlad_member)
    s.commit()
    samples(client, "ana", 1, 90, 90, 90)
    samples(client, "ana", 2, 90, 90, 90)
    assert [c["day"] for c in rewards(client, ana)["codes"]] == [1, 2]
    assert rewards(client, vlad)["codes"] == []


def test_codes_stay_after_leaving_the_crew(client, squad, monkeypatch):
    festival_day(monkeypatch, 2)
    ana, ioana, _ = squad
    samples(client, "ana", 1, 90, 90, 90)
    won = rewards(client, ioana)["codes"]
    assert len(won) == 1
    assert client.post("/api/crew/leave", headers=ioana).status_code == 204
    r = rewards(client, ioana)
    assert r["codes"] == won
    assert r["story"] == []
    assert r["days"][0]["average"] is None


def test_without_a_crew_there_is_nothing_to_judge(client, monkeypatch):
    festival_day(monkeypatch, 2)
    solo = user(client, "solo")
    samples(client, "solo", 1, 90, 90, 90)
    r = rewards(client, solo)
    assert r["days"][0]["status"] == "missed"
    assert r["codes"] == []


# --- story streak & giveaway -----------------------------------------------------


def test_sharing_the_story_ticks_today(client, squad, monkeypatch):
    festival_day(monkeypatch, 2)
    ana, _, _ = squad
    res = client.post("/api/rewards/story", headers=ana)
    assert res.status_code == 200, res.text
    r = res.json()
    assert r["shared_today"] is True
    mine = next(m for m in r["story"] if m["user_id"] == uid(client, "ana"))
    assert mine["days"] == [False, True, False, False, False]
    # Sharing twice the same day is still one tick.
    client.post("/api/rewards/story", headers=ana)
    assert len(db(client).exec(select(StoryShare)).all()) == 1
    assert rewards(client, squad[1])["shared_today"] is False


def test_sharing_outside_the_festival_does_not_count(client, squad, monkeypatch):
    festival_day(monkeypatch, -1)
    r = client.post("/api/rewards/story", headers=squad[0]).json()
    assert r["shared_today"] is False
    assert db(client).exec(select(StoryShare)).all() == []


def share_days(client, name, *days):
    s = db(client)
    for d in days:
        s.add(StoryShare(user_id=uid(client, name), day=d))
    s.commit()


def test_whole_crew_every_day_enters_the_giveaway(client, squad, monkeypatch):
    festival_day(monkeypatch, 6)
    for name in ("ana", "ioana", "radu"):
        share_days(client, name, 1, 2, 3, 4, 5)
    r = rewards(client, squad[0])
    assert r["current_day"] == 6
    assert r["giveaway_entered"] is True


def test_one_missed_story_keeps_the_crew_out(client, squad, monkeypatch):
    festival_day(monkeypatch, 6)
    share_days(client, "ana", 1, 2, 3, 4, 5)
    share_days(client, "ioana", 1, 2, 3, 4, 5)
    share_days(client, "radu", 1, 2, 4, 5)  # forgot day 3
    r = rewards(client, squad[0])
    assert r["giveaway_entered"] is False
    radu = next(m for m in r["story"] if m["display_name"].lower() == "radu")
    assert radu["days"] == [True, True, False, True, True]


# --- demo mode and account deletion --------------------------------------------


def test_demo_day_switcher_only_in_demo_mode(client, squad, monkeypatch):
    ana, _, _ = squad
    assert client.post("/api/rewards/demo/day", json={"day": 3}, headers=ana).status_code == 404
    monkeypatch.setenv("SHELLY_DEMO", "1")
    assert rewards(client, ana)["current_day"] == 1
    client.post("/api/rewards/health", json={"percent": 90}, headers=ana)
    res = client.post("/api/rewards/demo/day", json={"day": 2}, headers=ana)
    assert res.status_code == 200, res.text
    r = res.json()
    assert r["demo"] is True and r["current_day"] == 2
    # In the demo one reading is enough to judge a day.
    assert r["days"][0]["status"] == "won"
    assert len(r["codes"]) == 1
    assert client.post("/api/rewards/demo/day", json={"day": 9}, headers=ana).status_code == 422
    # Back to before the festival: the demo starts over.
    client.post("/api/rewards/story", headers=ana)
    r = client.post("/api/rewards/demo/day", json={"day": 0}, headers=ana).json()
    assert r["current_day"] == 0 and r["codes"] == []
    s = db(client)
    for table in (HealthSample, RewardCode, StoryShare):
        assert s.exec(select(table)).all() == []


def test_deleting_your_account_deletes_your_rewards(client, squad, monkeypatch):
    festival_day(monkeypatch, 2)
    ana, ioana, _ = squad
    samples(client, "ana", 1, 90, 90, 90)
    samples(client, "ana", 2, 90)
    share_days(client, "ana", 1, 2)
    rewards(client, ana)
    rewards(client, ioana)
    ana_id = uid(client, "ana")
    res = client.post("/api/auth/delete-account", json={"password": "beachplease"}, headers=ana)
    assert res.status_code in (200, 204), res.text
    s = db(client)
    for table in (HealthSample, RewardCode, StoryShare):
        assert s.exec(select(table).where(table.user_id == ana_id)).all() == []
    # Ioana keeps the code she won.
    assert len(s.exec(select(RewardCode)).all()) == 1
