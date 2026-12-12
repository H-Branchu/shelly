def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_create_and_list_greetings(client):
    created = client.post("/api/greetings", json={"name": "Lazar"})
    assert created.status_code == 201
    assert created.json()["message"].startswith("Hello, Lazar!")

    client.post("/api/greetings", json={"name": "Beach"})
    items = client.get("/api/greetings").json()
    assert [g["name"] for g in items] == ["Beach", "Lazar"]


def test_empty_name_rejected(client):
    assert client.post("/api/greetings", json={"name": ""}).status_code == 422


def test_serves_frontend(tmp_path, monkeypatch):
    import importlib

    from fastapi.testclient import TestClient

    (tmp_path / "index.html").write_text("<h1>shelly</h1>")
    monkeypatch.setenv("SHELLY_STATIC_DIR", str(tmp_path))
    from shelly_backend import app as app_module

    reloaded = importlib.reload(app_module)
    try:
        with TestClient(reloaded.app) as c:
            assert "<h1>shelly</h1>" in c.get("/").text
            assert c.get("/api/health").json() == {"status": "ok"}
    finally:
        monkeypatch.delenv("SHELLY_STATIC_DIR")
        importlib.reload(app_module)
