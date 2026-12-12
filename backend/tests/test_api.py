def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_create_and_list_greetings(client):
    created = client.post("/greetings", json={"name": "Lazar"})
    assert created.status_code == 201
    assert created.json()["message"].startswith("Hello, Lazar!")

    client.post("/greetings", json={"name": "Beach"})
    items = client.get("/greetings").json()
    assert [g["name"] for g in items] == ["Beach", "Lazar"]


def test_empty_name_rejected(client):
    assert client.post("/greetings", json={"name": ""}).status_code == 422
