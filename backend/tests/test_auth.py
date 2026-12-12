import pytest

from shelly_backend import auth as auth_module
from shelly_backend.models import User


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


def test_signup_returns_token_and_user(client):
    res = signup(client, display_name="Shelly 🐚")
    assert res.status_code == 201
    body = res.json()
    assert body["token"]
    assert body["user"]["username"] == "shelly"
    assert body["user"]["display_name"] == "Shelly 🐚"
    assert "password_hash" not in body["user"]


def test_signup_gives_a_random_default_avatar(client):
    first = signup(client, username="ana").json()["user"]["avatar_url"]
    second = signup(client, username="vlad").json()["user"]["avatar_url"]
    assert first.startswith("https://api.dicebear.com/")
    assert second.startswith("https://api.dicebear.com/")
    assert first != second
    token = signup(client, username="eve").json()["token"]
    me = client.get("/api/auth/me", headers=auth(token)).json()
    assert me["avatar_url"].startswith("https://api.dicebear.com/")


def test_username_is_trimmed_and_lowercased(client):
    assert signup(client, username="  Shelly ").json()["user"]["username"] == "shelly"
    assert signup(client, username="SHELLY").status_code == 409


def test_signup_validation(client):
    assert signup(client, username="ab").status_code == 422
    assert signup(client, password="123").status_code == 422
    assert signup(client, username="has space").status_code == 422


def test_signup_username_length_is_checked_after_trim(client):
    # Padding must not bypass the 3 character minimum.
    assert signup(client, username=" a ").status_code == 422
    assert signup(client, username="  ab  ").status_code == 422
    assert signup(client, username="   ").status_code == 422
    # Padding is still fine when the trimmed name is long enough.
    res = signup(client, username="  Abc  ")
    assert res.status_code == 201
    assert res.json()["user"]["username"] == "abc"


def test_signup_race_losing_the_unique_check_returns_409(client, monkeypatch):
    assert signup(client).status_code == 201  # "shelly" now exists

    real_select = auth_module.select

    def stale_select(*args, **kwargs):
        """Make the pre-check miss, as if another signup committed just after it."""
        return real_select(*args, **kwargs).where(User.id == -1)

    monkeypatch.setattr(auth_module, "select", stale_select)
    res = signup(client)
    assert res.status_code == 409
    assert res.json() == {"detail": "That username is taken"}
    monkeypatch.undo()

    # The failed transaction must not poison later requests.
    login = client.post(
        "/api/auth/login", json={"username": "shelly", "password": "beachplease"}
    )
    assert login.status_code == 200
    assert login.json()["user"]["username"] == "shelly"
    assert signup(client, username="someone_else").status_code == 201


def test_signup_requires_age_16(client):
    res = client.post(
        "/api/auth/signup", json={"username": "kiddo", "password": "beachplease"}
    )
    assert res.status_code == 422
    assert signup(client, username="kiddo", is_16_or_older=False).status_code == 422


def test_login_and_me(client):
    signup(client)
    res = client.post("/api/auth/login", json={"username": "Shelly", "password": "beachplease"})
    assert res.status_code == 200
    token = res.json()["token"]
    me = client.get("/api/auth/me", headers=auth(token))
    assert me.status_code == 200
    assert me.json()["username"] == "shelly"


def test_wrong_password_and_unknown_user_look_the_same(client):
    signup(client)
    wrong = client.post("/api/auth/login", json={"username": "shelly", "password": "nope123"})
    ghost = client.post("/api/auth/login", json={"username": "ghost", "password": "nope123"})
    assert wrong.status_code == ghost.status_code == 401
    assert wrong.json() == ghost.json()


def test_login_rate_limited_per_username(client):
    signup(client)
    bad = {"username": "shelly", "password": "wrongpass"}
    for _ in range(10):
        assert client.post("/api/auth/login", json=bad).status_code == 401
    assert client.post("/api/auth/login", json=bad).status_code == 429
    # even the right password is blocked until the window passes
    good = {"username": "shelly", "password": "beachplease"}
    assert client.post("/api/auth/login", json=good).status_code == 429
    # other users are not affected
    signup(client, username="other")
    assert (
        client.post("/api/auth/login", json={"username": "other", "password": "beachplease"})
        .status_code
        == 200
    )


def test_signup_rate_limited(client):
    for i in range(30):
        signup(client, username=f"user{i}")
    assert signup(client, username="onemore").status_code == 429


def test_me_requires_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=auth("bogus")).status_code == 401


def test_logout_invalidates_only_that_device(client):
    phone = signup(client).json()["token"]
    laptop = client.post(
        "/api/auth/login", json={"username": "shelly", "password": "beachplease"}
    ).json()["token"]
    assert client.post("/api/auth/logout", headers=auth(phone)).status_code == 204
    assert client.get("/api/auth/me", headers=auth(phone)).status_code == 401
    assert client.get("/api/auth/me", headers=auth(laptop)).status_code == 200


def test_delete_account(client):
    token = signup(client).json()["token"]
    url = "/api/auth/delete-account"
    assert client.post(url, json={"password": "wrong"}, headers=auth(token)).status_code == 403
    assert client.post(url, json={"password": "beachplease"}).status_code == 401
    res = client.post(url, json={"password": "beachplease"}, headers=auth(token))
    assert res.status_code == 204
    assert client.get("/api/auth/me", headers=auth(token)).status_code == 401
    login = client.post("/api/auth/login", json={"username": "shelly", "password": "beachplease"})
    assert login.status_code == 401
    # username is free again
    assert signup(client).status_code == 201


def test_demo_login_off_by_default(client, monkeypatch):
    monkeypatch.delenv("SHELLY_DEMO", raising=False)
    assert client.get("/api/auth/demo").status_code == 404
    assert client.post("/api/auth/demo/demo_shelly").status_code == 404


def test_demo_login_only_for_demo_accounts(client, monkeypatch):
    from shelly_backend.db import get_session

    monkeypatch.setenv("SHELLY_DEMO", "1")
    session = next(client.app.dependency_overrides[get_session]())
    auth_module.seed_demo_accounts(session)
    signup(client, username="real_user")

    names = [u["username"] for u in client.get("/api/auth/demo").json()]
    assert names == ["demo_shelly", "demo_ana", "demo_ioana", "demo_radu", "demo_vlad"]
    res = client.post("/api/auth/demo/demo_ana")
    assert res.status_code == 200
    assert res.json()["user"]["display_name"] == "Ana"
    # a real account can never be logged into without its password
    assert client.post("/api/auth/demo/real_user").status_code == 404


def test_password_is_hashed():
    from shelly_backend.auth import hash_password, verify_password

    stored = hash_password("beachplease")
    assert "beachplease" not in stored
    assert verify_password("beachplease", stored)
    assert not verify_password("wrong", stored)


def test_update_avatar(client):
    token = signup(client).json()["token"]
    url = "https://api.dicebear.com/9.x/fun-emoji/svg?seed=shelly123"

    res = client.patch("/api/auth/avatar", json={"avatar_url": url}, headers=auth(token))
    assert res.status_code == 200
    assert res.json()["avatar_url"] == url

    me = client.get("/api/auth/me", headers=auth(token))
    assert me.status_code == 200
    assert me.json()["avatar_url"] == url

    bad = client.patch(
        "/api/auth/avatar",
        json={"avatar_url": "https://evil.example.com/pfp.png"},
        headers=auth(token),
    )
    assert bad.status_code == 422

    unauth = client.patch("/api/auth/avatar", json={"avatar_url": url})
    assert unauth.status_code == 401
