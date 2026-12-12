from fastapi.testclient import TestClient

from shelly_backend import weather

FAKE_PAYLOAD = {
    "timezone": "Europe/Bucharest",
    "daily": {
        "time": ["2026-12-12"],
        "uv_index_max": [6.4],
        "precipitation_probability_max": [35],
    },
}


def test_weather_returns_uv_and_rain(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(weather, "fetch_open_meteo", lambda lat, lon: FAKE_PAYLOAD)
    res = client.get("/api/weather", params={"lat": 44.43, "lon": 26.1})
    assert res.status_code == 200
    assert res.json() == {
        "date": "2026-12-12",
        "uv_index": 6.4,
        "uv_level": "high",
        "rain_probability": 35,
        "timezone": "Europe/Bucharest",
    }


def test_weather_rejects_bad_coordinates(client: TestClient) -> None:
    assert client.get("/api/weather", params={"lat": 200, "lon": 0}).status_code == 422


def test_uv_levels() -> None:
    assert [weather.uv_level(x) for x in (None, 1, 4, 7, 9, 12)] == [
        None, "low", "moderate", "high", "very high", "extreme",
    ]
