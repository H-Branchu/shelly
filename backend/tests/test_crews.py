from datetime import UTC, datetime, timedelta

import pytest

from shelly_backend import auth as auth_module
from shelly_backend import crews as crews_module


@pytest.fixture(autouse=True)
def reset_rate_limits():
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    crews_module.failed_joins.reset()
    yield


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


def test_requires_login(client):
    assert client.get("/api/crew").status_code == 401
    assert client.post("/api/crew", json={"name": "x"}).status_code == 401
    assert client.post("/api/crew/join", json={"code": "ABCDEFGH"}).status_code == 401


def test_no_crew_yet(client):
    h = user(client, "ana")
    res = client.get("/api/crew", headers=h)
    assert res.status_code == 200 and res.json() is None


def test_create_and_join(client):
    ana, vlad = user(client, "ana"), user(client, "vlad")
    crew = create(client, ana).json()
    assert crew["name"] == "Plaja Squad"
    assert len(crew["invite_code"]) == 8
    assert [m["username"] for m in crew["members"]] == ["ana"]
    assert crew["members"][0]["is_owner"]

    # codes are forgiving about case, dashes and spaces
    messy = f"{crew['invite_code'][:4].lower()}-{crew['invite_code'][4:]} "
    joined = join(client, vlad, messy)
    assert joined.status_code == 200
    assert [m["username"] for m in joined.json()["members"]] == ["ana", "vlad"]
    # both see the same crew
    assert client.get("/api/crew", headers=ana).json()["id"] == crew["id"]
    assert client.get("/api/crew", headers=vlad).json()["id"] == crew["id"]


def test_codes_are_random_and_unique(client):
    codes = {crews_module.new_invite_code() for _ in range(1000)}
    assert len(codes) == 1000
    assert all(set(c) <= set(crews_module.CODE_ALPHABET) for c in codes)


def test_cannot_be_in_two_crews(client):
    ana, vlad = user(client, "ana"), user(client, "vlad")
    code_a = create(client, ana).json()["invite_code"]
    code_v = create(client, vlad, "Other").json()["invite_code"]
    assert create(client, ana, "Second").status_code == 409  # create a second
    assert join(client, ana, code_a).status_code == 409  # join own crew again
    assert join(client, ana, code_v).status_code == 409  # join another crew


def test_wrong_and_expired_codes(client):
    ana, vlad = user(client, "ana"), user(client, "vlad")
    assert join(client, vlad, "ZZZZZZZZ").status_code == 404
    crew = create(client, ana).json()

    from shelly_backend.db import get_session
    from shelly_backend.models import Crew

    s = next(client.app.dependency_overrides[get_session]())
    row = s.get(Crew, crew["id"])
    row.invite_expires_at = datetime.now(UTC) - timedelta(minutes=1)
    s.add(row)
    s.commit()
    assert join(client, vlad, crew["invite_code"]).status_code == 404


def test_guessing_codes_is_rate_limited(client):
    h = user(client, "guesser")
    for _ in range(10):
        assert join(client, h, "ZZZZZZZZ").status_code == 404
    assert join(client, h, "ZZZZZZZZ").status_code == 429


def test_crew_is_full(client, monkeypatch):
    monkeypatch.setattr(crews_module, "MAX_CREW_SIZE", 3)
    owner = user(client, "owner")
    code = create(client, owner).json()["invite_code"]
    assert join(client, user(client, "mem1"), code).status_code == 200
    assert join(client, user(client, "mem2"), code).status_code == 200
    res = join(client, user(client, "mem3"), code)
    assert res.status_code == 409 and "full" in res.json()["detail"]


def test_new_invite_kills_old_code_and_is_owner_only(client):
    ana, vlad, ion = user(client, "ana"), user(client, "vlad"), user(client, "ion")
    old = create(client, ana).json()["invite_code"]
    join(client, vlad, old)
    assert client.post("/api/crew/invite", headers=vlad).status_code == 403
    new = client.post("/api/crew/invite", headers=ana).json()["invite_code"]
    assert new != old
    assert join(client, ion, old).status_code == 404
    assert join(client, ion, new).status_code == 200


def test_owner_removes_member_and_access_is_gone(client):
    ana, vlad = user(client, "ana"), user(client, "vlad")
    crew = create(client, ana).json()
    vlad_id = join(client, vlad, crew["invite_code"]).json()["members"][1]["id"]
    res = client.delete(f"/api/crew/members/{vlad_id}", headers=ana)
    assert res.status_code == 200
    assert [m["username"] for m in res.json()["members"]] == ["ana"]
    assert client.get("/api/crew", headers=vlad).json() is None


def test_only_owner_removes_and_only_from_own_crew(client):
    ana, vlad, ion, eve = (user(client, n) for n in ("ana", "vlad", "ion", "eve"))
    crew_a = create(client, ana).json()
    members = join(client, vlad, crew_a["invite_code"]).json()["members"]
    ana_id = members[0]["id"]
    # a member can't remove the owner
    assert client.delete(f"/api/crew/members/{ana_id}", headers=vlad).status_code == 403
    # an owner of ANOTHER crew can't remove people from crew A (changing the id -> 404)
    crew_b = create(client, ion, "B").json()
    vlad_id = members[1]["id"]
    assert client.delete(f"/api/crew/members/{vlad_id}", headers=ion).status_code == 404
    # someone with no crew can't either
    assert client.delete(f"/api/crew/members/{vlad_id}", headers=eve).status_code == 404
    assert len(client.get("/api/crew", headers=ana).json()["members"]) == 2
    assert crew_b["id"] != crew_a["id"]


def test_owner_leaves_hands_over_to_oldest_member(client):
    ana, vlad, ion = user(client, "ana"), user(client, "vlad"), user(client, "ion")
    code = create(client, ana).json()["invite_code"]
    join(client, vlad, code)
    join(client, ion, code)
    assert client.post("/api/crew/leave", headers=ana).status_code == 204
    crew = client.get("/api/crew", headers=vlad).json()
    assert [m["username"] for m in crew["members"]] == ["vlad", "ion"]
    assert crew["members"][0]["is_owner"]
    assert client.get("/api/crew", headers=ana).json() is None
    # ana can now start or join another crew
    assert create(client, ana, "New").status_code == 201


def test_last_member_leaving_deletes_crew(client):
    ana, vlad = user(client, "ana"), user(client, "vlad")
    code = create(client, ana).json()["invite_code"]
    client.post("/api/crew/leave", headers=ana)
    assert join(client, vlad, code).status_code == 404
    assert client.post("/api/crew/leave", headers=ana).status_code == 404


def test_deleting_account_leaves_crew(client):
    ana, vlad = user(client, "ana"), user(client, "vlad")
    code = create(client, ana).json()["invite_code"]
    join(client, vlad, code)
    res = client.post(
        "/api/auth/delete-account", json={"password": "beachplease"}, headers=ana
    )
    assert res.status_code == 204
    crew = client.get("/api/crew", headers=vlad).json()
    assert [m["username"] for m in crew["members"]] == ["vlad"]
    assert crew["members"][0]["is_owner"]


def test_demo_crew(client, monkeypatch):
    from shelly_backend.db import get_session

    s = next(client.app.dependency_overrides[get_session]())
    auth_module.seed_demo_accounts(s)
    crews_module.seed_demo_crew(s)
    crews_module.seed_demo_crew(s)  # running twice is harmless
    monkeypatch.setenv("SHELLY_DEMO", "1")
    shelly = client.post("/api/auth/demo/demo_shelly").json()["token"]
    vlad = client.post("/api/auth/demo/demo_vlad").json()["token"]
    crew = client.get("/api/crew", headers={"Authorization": f"Bearer {shelly}"}).json()
    assert crew["name"] == "Plaja Squad"
    assert [m["username"] for m in crew["members"]] == ["demo_shelly", "demo_ana"]
    assert client.get("/api/crew", headers={"Authorization": f"Bearer {vlad}"}).json() is None
