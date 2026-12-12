import pytest

from shelly_backend import auth as auth_module

PASSWORD = "beachplease"


@pytest.fixture(autouse=True)
def reset_rate_limits():
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    yield


def signup(client, username: str) -> dict[str, str]:
    res = client.post(
        "/api/auth/signup",
        json={"username": username, "password": PASSWORD, "is_16_or_older": True},
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['token']}"}


def read(client, headers: dict[str, str], **body: object):
    payload = {"device_name": "Phone", "level": 50, "charging": False, **body}
    return client.post("/api/battery", json=payload, headers=headers)


def test_battery_requires_login(client):
    assert client.get("/api/battery").status_code == 401
    assert read(client, {}).status_code == 401
    assert client.delete("/api/battery/1").status_code == 401


def test_create_list_filter_and_delete_battery_readings(client):
    alice = signup(client, "alice")

    first = read(
        client,
        alice,
        device_name="Laptop",
        level=78,
        charging=True,
        note="Desk",
    )
    assert first.status_code == 201
    first_body = first.json()
    assert first_body["device_name"] == "Laptop"
    assert first_body["level"] == 78
    assert first_body["charging"] is True
    assert first_body["note"] == "Desk"
    assert "user_id" not in first_body
    first_id = first_body["id"]

    second = read(client, alice, device_name="Phone", level=42)
    assert second.status_code == 201

    all_readings = client.get("/api/battery", headers=alice).json()
    assert [r["device_name"] for r in all_readings] == ["Phone", "Laptop"]

    laptop_only = client.get(
        "/api/battery", params={"device_name": "Laptop"}, headers=alice
    ).json()
    assert len(laptop_only) == 1
    assert laptop_only[0]["level"] == 78
    assert laptop_only[0]["charging"] is True
    assert laptop_only[0]["note"] == "Desk"

    assert client.delete(f"/api/battery/{first_id}", headers=alice).status_code == 204
    assert client.delete(f"/api/battery/{first_id}", headers=alice).status_code == 404
    assert client.get("/api/battery", headers=alice).json()[0]["device_name"] == "Phone"


def test_readings_are_private_to_the_logged_in_user(client):
    alice = signup(client, "alice")
    bob = signup(client, "bob")

    alice_reading = read(client, alice, device_name="Alice phone", level=90)
    assert alice_reading.status_code == 201
    reading_id = alice_reading.json()["id"]

    # Bob sees an empty history, even when he filters for Alice's device.
    assert client.get("/api/battery", headers=bob).json() == []
    assert (
        client.get(
            "/api/battery", params={"device_name": "Alice phone"}, headers=bob
        ).json()
        == []
    )

    # Bob cannot delete Alice's reading, and gets the same 404 as a missing id.
    assert client.delete(f"/api/battery/{reading_id}", headers=bob).status_code == 404
    assert client.get("/api/battery", headers=alice).json()[0]["id"] == reading_id

    # Alice can still delete her own reading.
    assert client.delete(f"/api/battery/{reading_id}", headers=alice).status_code == 204


@pytest.mark.parametrize("level", [101, -1])
def test_battery_level_is_bounded(client, level):
    alice = signup(client, "alice")
    assert read(client, alice, level=level).status_code == 422
    assert read(client, alice, level=100).status_code == 201
    assert read(client, alice, level=0).status_code == 201


@pytest.mark.parametrize("name", ["", "   ", "\n\t"])
def test_device_name_must_not_be_blank(client, name):
    alice = signup(client, "alice")
    assert read(client, alice, device_name=name).status_code == 422


def test_long_device_name_and_note_are_rejected(client):
    alice = signup(client, "alice")
    assert read(client, alice, device_name="x" * 101).status_code == 422
    assert read(client, alice, note="x" * 251).status_code == 422


def test_text_is_trimmed(client):
    alice = signup(client, "alice")
    res = read(client, alice, device_name="  Pixel 9  ", note="  hot  ")
    assert res.status_code == 201
    assert res.json()["device_name"] == "Pixel 9"
    assert res.json()["note"] == "hot"


def test_limit_is_validated(client):
    alice = signup(client, "alice")
    assert client.get("/api/battery", params={"limit": 0}, headers=alice).status_code == 422
    assert (
        client.get("/api/battery", params={"limit": 201}, headers=alice).status_code == 422
    )
    assert client.get("/api/battery", params={"limit": 1}, headers=alice).status_code == 200


def test_account_deletion_removes_battery_data(client):
    alice = signup(client, "alice")
    bob = signup(client, "bob")
    assert read(client, alice, device_name="Alice phone").status_code == 201
    assert read(client, bob, device_name="Bob phone").status_code == 201

    deleted = client.post(
        "/api/auth/delete-account",
        json={"password": PASSWORD},
        headers=alice,
    )
    assert deleted.status_code == 204

    # Alice's token is gone, and her rows are not handed to a future user.
    assert client.get("/api/battery", headers=alice).status_code == 401
    assert [r["device_name"] for r in client.get("/api/battery", headers=bob).json()] == [
        "Bob phone"
    ]
