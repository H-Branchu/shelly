"""Crew tests. Names in brackets match the [TEST] items in the crew checklist."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.exc import IntegrityError
from sqlmodel import delete, func, select

from shelly_backend import auth as auth_module
from shelly_backend import crews as crews_module
from shelly_backend.db import get_session
from shelly_backend.models import Crew, CrewMember, User


@pytest.fixture(autouse=True)
def reset_rate_limits():
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    crews_module.failed_joins.reset()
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


def create(client, h, name="Plaja Squad"):
    return client.post("/api/crew", json={"name": name}, headers=h)


def join(client, h, code):
    return client.post("/api/crew/join", json={"code": code}, headers=h)


def crew_of(client, h):
    return client.get("/api/crew", headers=h).json()


def names(crew):
    return [m["username"] for m in crew["members"]]


def count(client, model):
    return db(client).exec(select(func.count()).select_from(model)).one()


# --- basics --------------------------------------------------------------------


def test_requires_login(client):
    assert client.get("/api/crew").status_code == 401
    assert client.post("/api/crew", json={"name": "x"}).status_code == 401
    assert client.post("/api/crew/join", json={"code": "ABCDEFGH"}).status_code == 401


def test_no_crew_yet(client):
    res = client.get("/api/crew", headers=user(client, "ana"))
    assert res.status_code == 200 and res.json() is None


# --- 1. creating a team ----------------------------------------------------------


def test_create_makes_owner_and_first_member(client):  # [TEST 1.1]
    ana = user(client, "ana")
    crew = create(client, ana).json()
    assert crew["name"] == "Plaja Squad"
    assert names(crew) == ["ana"]
    assert crew["members"][0]["is_owner"]
    assert crew["owner_id"] == crew["members"][0]["id"]
    # Timezone-aware on the wire so the app shows the real local expiry time.
    assert crew["invite_expires_at"].endswith("Z")


def test_already_in_team_cannot_create_another(client):  # [TEST 1.2]
    ana = user(client, "ana")
    create(client, ana)
    res = create(client, ana, "Second")
    assert res.status_code == 409
    assert "already in a crew" in res.json()["detail"]
    assert count(client, Crew) == 1


def test_double_tap_create_makes_one_team(client, monkeypatch):  # [TEST 1.3]
    ana = user(client, "ana")
    assert create(client, ana).status_code == 201
    # Simulate the second tap arriving before the first one finished: the code-level
    # "already in a crew?" check passes, so only the database can stop it.
    monkeypatch.setattr(crews_module, "_membership", lambda session, user: None)
    assert create(client, ana, "Again").status_code == 409
    assert count(client, Crew) == 1
    assert count(client, CrewMember) == 1


def test_team_name_rules(client):
    ana = user(client, "ana")
    assert create(client, ana, "").status_code == 422
    assert create(client, ana, "   ").status_code == 422
    assert create(client, ana, "x" * 41).status_code == 422
    crew = create(client, ana, "  Gașca  din   Țara 🐚 ă ș ț  ").json()
    assert crew["name"] == "Gașca din Țara 🐚 ă ș ț"
    res = client.patch("/api/crew", json={"name": "<script>alert(1)</script>"}, headers=ana)
    # Stored as plain text; React renders it as text, never as HTML.
    assert res.json()["name"] == "<script>alert(1)</script>"


# --- 2. invites ------------------------------------------------------------------


def test_codes_are_random_and_not_the_team_id(client):
    codes = {crews_module.new_invite_code() for _ in range(2000)}
    assert len(codes) == 2000
    assert all(len(c) == 8 and set(c) <= set(crews_module.CODE_ALPHABET) for c in codes)
    crew = create(client, user(client, "ana")).json()
    assert str(crew["id"]) not in crew["invite_code"]


def test_valid_code_joins_and_sees_team(client):  # [TEST 2.1]
    ana, vlad = user(client, "ana"), user(client, "vlad")
    code = create(client, ana).json()["invite_code"]
    # forgiving about case, dashes, spaces, or pasting the whole invite link
    messy = f" {code[:4].lower()}-{code[4:]} "
    assert names(join(client, vlad, messy).json()) == ["ana", "vlad"]
    assert names(crew_of(client, vlad)) == ["ana", "vlad"]
    assert names(crew_of(client, ana)) == ["ana", "vlad"]
    ion = user(client, "ion")
    assert join(client, ion, f"https://shelly.example/?join={code}").status_code == 200


def test_expired_regenerated_and_made_up_codes_fail(client):  # [TEST 2.2]
    ana, vlad = user(client, "ana"), user(client, "vlad")
    # made up
    res = join(client, vlad, "ZZZZZZZZ")
    assert res.status_code == 404 and "wrong or expired" in res.json()["detail"]
    # regenerated: the old code dies
    old = create(client, ana).json()["invite_code"]
    new = client.post("/api/crew/invite", headers=ana).json()["invite_code"]
    assert new != old
    assert join(client, vlad, old).status_code == 404
    # expired
    s = db(client)
    row = s.exec(select(Crew)).one()
    row.invite_expires_at = datetime.now(UTC) - timedelta(minutes=1)
    s.add(row)
    s.commit()
    assert join(client, vlad, new).status_code == 404
    assert crew_of(client, vlad) is None
    assert names(crew_of(client, ana)) == ["ana"]


def test_joining_full_team_is_blocked(client, monkeypatch):  # [TEST 2.3]
    monkeypatch.setattr(crews_module, "MAX_CREW_SIZE", 3)
    code = create(client, user(client, "owner")).json()["invite_code"]
    assert join(client, user(client, "mem1"), code).status_code == 200
    assert join(client, user(client, "mem2"), code).status_code == 200
    late = user(client, "mem3")
    res = join(client, late, code)
    assert res.status_code == 409 and "full" in res.json()["detail"]
    assert crew_of(client, late) is None


def test_joining_own_team_again_no_duplicate(client):  # [TEST 2.4]
    ana = user(client, "ana")
    code = create(client, ana).json()["invite_code"]
    assert join(client, ana, code).status_code == 409
    assert names(crew_of(client, ana)) == ["ana"]
    assert count(client, CrewMember) == 1


def test_member_of_other_team_opening_invite_is_blocked(client):  # [TEST 2.5]
    ana, vlad = user(client, "ana"), user(client, "vlad")
    code_a = create(client, ana).json()["invite_code"]
    create(client, vlad, "Vlad's crew")
    res = join(client, vlad, code_a)
    assert res.status_code == 409 and "Leave it first" in res.json()["detail"]
    assert names(crew_of(client, vlad)) == ["vlad"]
    # after leaving, the same invite works
    client.post("/api/crew/leave", headers=vlad)
    assert join(client, vlad, code_a).status_code == 200


def test_two_people_race_for_last_spot(client, monkeypatch):  # [TEST 2.6]
    monkeypatch.setattr(crews_module, "MAX_CREW_SIZE", 2)
    code = create(client, user(client, "owner")).json()["invite_code"]
    first, second = user(client, "first"), user(client, "second")
    # Simulate both requests seeing seat 1 as free at the same moment: the
    # application check can't help, only the database's unique (crew, seat) can.
    monkeypatch.setattr(crews_module, "_free_seat", lambda session, crew_id: 1)
    assert join(client, first, code).status_code == 200
    res = join(client, second, code)
    assert res.status_code == 409 and "full" in res.json()["detail"]
    assert crew_of(client, second) is None
    assert count(client, CrewMember) == 2


def test_guessing_codes_is_rate_limited(client):
    h = user(client, "guesser")
    for _ in range(10):
        assert join(client, h, "ZZZZZZZZ").status_code == 404
    assert join(client, h, "ZZZZZZZZ").status_code == 429


# --- 3. authorization -------------------------------------------------------------


def test_outsider_cannot_reach_a_team_by_id(client):  # [TEST 3.1]
    ana, eve = user(client, "ana"), user(client, "eve")
    crew = create(client, ana).json()
    # There is no route that takes a team id at all: the server always uses the
    # caller's own crew. Trying ids gets nothing (stronger than a 403).
    for path in (f"/api/crew/{crew['id']}", f"/api/crew/{crew['id']}/members"):
        assert client.get(path, headers=eve).status_code in (404, 405)
    assert crew_of(client, eve) is None
    # and an outsider can't act on it
    member_id = crew["members"][0]["id"]
    assert client.delete(f"/api/crew/members/{member_id}", headers=eve).status_code == 404
    assert client.post("/api/crew/invite", headers=eve).status_code == 404


def test_member_cannot_do_owner_actions(client):  # [TEST 3.2]
    ana, vlad = user(client, "ana"), user(client, "vlad")
    crew = create(client, ana).json()
    join(client, vlad, crew["invite_code"])
    ana_id = crew["members"][0]["id"]
    for method, path, body in (
        ("DELETE", f"/api/crew/members/{ana_id}", None),  # kick
        ("POST", "/api/crew/invite", None),  # regenerate invite
        ("PATCH", "/api/crew", {"name": "Hacked"}),  # rename
        ("POST", "/api/crew/disband", None),  # delete team
    ):
        res = client.request(method, path, json=body, headers=vlad)
        assert res.status_code == 403, (method, path)
    after = crew_of(client, ana)
    assert after["name"] == "Plaja Squad" and after["invite_code"] == crew["invite_code"]
    assert names(after) == ["ana", "vlad"]


def test_owner_of_another_crew_cannot_kick(client):
    ana, vlad, eve = user(client, "ana"), user(client, "vlad"), user(client, "eve")
    code = create(client, ana).json()["invite_code"]
    vlad_id = join(client, vlad, code).json()["members"][1]["id"]
    create(client, eve, "Eve's crew")
    res = client.delete(f"/api/crew/members/{vlad_id}", headers=eve)
    assert res.status_code == 404 and "isn't in your crew" in res.json()["detail"]
    assert names(crew_of(client, ana)) == ["ana", "vlad"]


def test_kicked_user_loses_access_immediately(client):  # [TEST 3.3 + 4.4]
    ana, vlad = user(client, "ana"), user(client, "vlad")
    crew = create(client, ana).json()
    vlad_id = join(client, vlad, crew["invite_code"]).json()["members"][1]["id"]
    res = client.delete(f"/api/crew/members/{vlad_id}", headers=ana)
    assert res.status_code == 200 and names(res.json()) == ["ana"]
    # every request vlad makes now acts as "not in a crew"
    assert crew_of(client, vlad) is None
    assert client.post("/api/crew/leave", headers=vlad).status_code == 404
    assert client.post("/api/crew/invite", headers=vlad).status_code == 404


def test_user_comes_from_token_not_body(client):
    ana, vlad = user(client, "ana"), user(client, "vlad")
    crew = create(client, ana).json()
    # Extra ids in the body are ignored: vlad joins as vlad, never as someone else.
    res = client.post(
        "/api/crew/join",
        json={"code": crew["invite_code"], "user_id": crew["owner_id"], "crew_id": 999},
        headers=vlad,
    )
    assert names(res.json()) == ["ana", "vlad"]


def test_team_page_shows_only_names_roles_and_pictures(client):
    crew = create(client, user(client, "ana")).json()
    assert set(crew["members"][0]) == {
        "id",
        "username",
        "display_name",
        "avatar_url",
        "is_owner",
        "joined_at",
    }
    assert crew["members"][0]["avatar_url"].startswith("https://api.dicebear.com/")


# --- 4. leaving / kicking / deleting ------------------------------------------------


def test_member_leaves(client):  # [TEST 4.1]
    ana, vlad = user(client, "ana"), user(client, "vlad")
    code = create(client, ana).json()["invite_code"]
    join(client, vlad, code)
    assert client.post("/api/crew/leave", headers=vlad).status_code == 204
    assert names(crew_of(client, ana)) == ["ana"]
    assert crew_of(client, vlad) is None
    assert create(client, vlad, "Vlad's crew").status_code == 201


def test_owner_leaves_hands_over(client):  # [TEST 4.2]
    ana, vlad, ion = user(client, "ana"), user(client, "vlad"), user(client, "ion")
    code = create(client, ana).json()["invite_code"]
    join(client, vlad, code)
    join(client, ion, code)
    client.post("/api/crew/leave", headers=ana)
    crew = crew_of(client, vlad)
    assert names(crew) == ["vlad", "ion"]
    assert crew["members"][0]["is_owner"] and crew["owner_id"] == crew["members"][0]["id"]
    # the new owner really has owner powers
    assert client.post("/api/crew/invite", headers=vlad).status_code == 200


def test_last_member_leaving_cleans_up(client):  # [TEST 4.3]
    ana, vlad = user(client, "ana"), user(client, "vlad")
    code = create(client, ana).json()["invite_code"]
    client.post("/api/crew/leave", headers=ana)
    assert count(client, Crew) == 0 and count(client, CrewMember) == 0
    assert join(client, vlad, code).status_code == 404


def test_owner_disbands(client):
    ana, vlad = user(client, "ana"), user(client, "vlad")
    join(client, vlad, create(client, ana).json()["invite_code"])
    assert client.post("/api/crew/disband", headers=ana).status_code == 204
    assert crew_of(client, ana) is None and crew_of(client, vlad) is None
    assert count(client, Crew) == 0 and count(client, CrewMember) == 0


def test_deleting_account_leaves_crew_and_team_keeps_working(client):
    ana, vlad, ion = user(client, "ana"), user(client, "vlad"), user(client, "ion")
    code = create(client, ana).json()["invite_code"]
    join(client, vlad, code)
    res = client.post("/api/auth/delete-account", json={"password": "beachplease"}, headers=ana)
    assert res.status_code == 204
    crew = crew_of(client, vlad)
    assert names(crew) == ["vlad"] and crew["members"][0]["is_owner"]
    new_code = client.post("/api/crew/invite", headers=vlad).json()["invite_code"]
    assert join(client, ion, new_code).status_code == 200


def test_seat_is_reused_after_someone_leaves(client, monkeypatch):
    monkeypatch.setattr(crews_module, "MAX_CREW_SIZE", 2)
    ana, vlad, ion = user(client, "ana"), user(client, "vlad"), user(client, "ion")
    code = create(client, ana).json()["invite_code"]
    join(client, vlad, code)
    assert join(client, ion, code).status_code == 409
    client.post("/api/crew/leave", headers=vlad)
    assert join(client, ion, code).status_code == 200


# --- data integrity ------------------------------------------------------------


def test_crew_membership_foreign_key_is_enforced(client):
    ana = user(client, "ana")
    s = db(client)
    uid = s.exec(select(User).where(User.username == "ana")).one().id
    s.add(CrewMember(user_id=uid, crew_id=9999, seat=0))
    with pytest.raises(IntegrityError):
        s.commit()
    s.rollback()
    assert count(client, CrewMember) == 0


def test_join_while_crew_disappears_is_404_not_500(client, monkeypatch):
    """A disband racing a join must not leave a membership or a 500."""
    ana, vlad = user(client, "ana"), user(client, "vlad")
    code = create(client, ana).json()["invite_code"]

    def vanish(session, crew_id):
        # The owner disbands between our invite lookup and our seat insert.
        session.exec(delete(CrewMember).where(CrewMember.crew_id == crew_id))  # type: ignore[arg-type]
        session.exec(delete(Crew).where(Crew.id == crew_id))  # type: ignore[arg-type]
        session.commit()
        return 0

    monkeypatch.setattr(crews_module, "_free_seat", vanish)
    res = join(client, vlad, code)
    assert res.status_code == 404, res.text
    assert "wrong or expired" in res.json()["detail"]
    assert count(client, CrewMember) == 0
    assert crew_of(client, vlad) is None


def test_legacy_orphans_do_not_block_creating_a_crew(client):
    """Rows left by older builds must be healed, not break every new crew."""
    ana = user(client, "ana")
    create(client, ana)
    s = db(client)
    # Simulate a database written before foreign keys were enforced: the crew is
    # gone but its membership row (crew_id=1, seat=0) stayed behind.
    s.connection().exec_driver_sql("PRAGMA foreign_keys=OFF")
    s.connection().exec_driver_sql("DELETE FROM crew")
    s.commit()
    s.connection().exec_driver_sql("PRAGMA foreign_keys=ON")
    assert count(client, Crew) == 0 and count(client, CrewMember) == 1

    crews_module.cleanup_orphans(s)
    assert count(client, Crew) == 0 and count(client, CrewMember) == 0

    # SQLite reuses crew id 1; without the cleanup seat 0 would collide.
    assert create(client, ana, "Rebuilt").status_code == 201
    assert names(crew_of(client, ana)) == ["ana"]


# --- demo ----------------------------------------------------------------------


def test_demo_crew(client, monkeypatch):
    s = db(client)
    auth_module.seed_demo_accounts(s)
    crews_module.seed_demo_crew(s)
    crews_module.seed_demo_crew(s)  # running twice is harmless
    monkeypatch.setenv("SHELLY_DEMO", "1")
    shelly = client.post("/api/auth/demo/demo_shelly").json()["token"]
    vlad = client.post("/api/auth/demo/demo_vlad").json()["token"]
    crew = crew_of(client, {"Authorization": f"Bearer {shelly}"})
    assert crew["name"] == "Plaja Squad 🌊"
    assert names(crew) == ["demo_shelly", "demo_ana", "demo_ioana", "demo_radu"]
    v = {"Authorization": f"Bearer {vlad}"}
    assert crew_of(client, v) is None
    assert names(join(client, v, crew["invite_code"]).json())[-1] == "demo_vlad"
