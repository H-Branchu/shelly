def signup(client, username="shelly", password="beachplease", **extra):
    return client.post(
        "/api/auth/signup", json={"username": username, "password": password, **extra}
    )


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


def test_duplicate_username_rejected(client):
    signup(client)
    assert signup(client, username="SHELLY").status_code == 409


def test_signup_validation(client):
    assert signup(client, username="ab").status_code == 422
    assert signup(client, password="123").status_code == 422
    assert signup(client, username="has space").status_code == 422


def test_login_and_me(client):
    signup(client)
    res = client.post("/api/auth/login", json={"username": "Shelly", "password": "beachplease"})
    assert res.status_code == 200
    token = res.json()["token"]
    me = client.get("/api/auth/me", headers=auth(token))
    assert me.status_code == 200
    assert me.json()["username"] == "shelly"


def test_wrong_password(client):
    signup(client)
    res = client.post("/api/auth/login", json={"username": "shelly", "password": "nope123"})
    assert res.status_code == 401
    res = client.post("/api/auth/login", json={"username": "ghost", "password": "nope123"})
    assert res.status_code == 401


def test_me_requires_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=auth("bogus")).status_code == 401


def test_logout_invalidates_token(client):
    token = signup(client).json()["token"]
    assert client.post("/api/auth/logout", headers=auth(token)).status_code == 204
    assert client.get("/api/auth/me", headers=auth(token)).status_code == 401


def test_password_is_hashed():
    from shelly_backend.auth import hash_password, verify_password

    stored = hash_password("beachplease")
    assert "beachplease" not in stored
    assert verify_password("beachplease", stored)
    assert not verify_password("wrong", stored)
