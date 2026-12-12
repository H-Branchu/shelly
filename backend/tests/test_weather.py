import io
import json
import time
from collections.abc import Iterator
from http.client import IncompleteRead
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlparse

import pytest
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


class FakeResponse(io.BytesIO):
    """Minimal stand-in for the object urlopen() returns."""


@pytest.fixture(autouse=True)
def isolated_weather(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """No test may touch the real network or inherit another test's cache."""
    weather._cache.clear()

    def blocked(*_: Any, **__: Any) -> None:
        raise AssertionError("test made an unexpected network call")

    monkeypatch.setattr(weather, "urlopen", blocked)
    yield
    weather._cache.clear()


def stub_upstream(
    monkeypatch: pytest.MonkeyPatch,
    *,
    payload: Any = None,
    body: bytes | None = None,
    error: BaseException | None = None,
    calls: list[tuple[str, float]] | None = None,
) -> None:
    """Replace urlopen with a stub that records calls."""

    def fake_urlopen(url: str, timeout: float) -> FakeResponse:
        if calls is not None:
            calls.append((url, timeout))
        if error is not None:
            raise error
        data = body if body is not None else json.dumps(payload).encode()
        return FakeResponse(data)

    monkeypatch.setattr(weather, "urlopen", fake_urlopen)


def test_weather_returns_uv_and_rain(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[tuple[str, float]] = []
    stub_upstream(monkeypatch, payload=FAKE_PAYLOAD, calls=calls)

    res = client.get("/api/weather", params={"lat": 44.43, "lon": 26.1})

    assert res.status_code == 200
    assert res.json() == {
        "date": "2026-12-12",
        "uv_index": 6.4,
        "uv_level": "high",
        "rain_probability": 35,
        "timezone": "Europe/Bucharest",
    }

    # The upstream request is correct: free endpoint, no key, daily fields,
    # provider-side timezone and a single forecast day.
    url, timeout = calls[0]
    parsed = urlparse(url)
    query = parse_qs(parsed.query)
    assert f"{parsed.scheme}://{parsed.netloc}{parsed.path}" == weather.OPEN_METEO_URL
    assert query["daily"] == ["uv_index_max,precipitation_probability_max"]
    assert query["timezone"] == ["auto"]
    assert query["forecast_days"] == ["1"]
    assert float(query["latitude"][0]) == pytest.approx(44.43)
    assert float(query["longitude"][0]) == pytest.approx(26.1)
    assert "key" not in query and "apikey" not in url.lower()
    assert timeout == weather.TIMEOUT_SECONDS


def test_weather_accepts_null_uv_and_rain(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Polar night / missing model data must not crash the endpoint."""
    stub_upstream(
        monkeypatch,
        payload={
            "timezone": "Antarctica/McMurdo",
            "daily": {
                "time": ["2026-06-21"],
                "uv_index_max": [None],
                "precipitation_probability_max": [None],
            },
        },
    )

    res = client.get("/api/weather", params={"lat": -77.85, "lon": 166.67})

    assert res.status_code == 200
    assert res.json() == {
        "date": "2026-06-21",
        "uv_index": None,
        "uv_level": None,
        "rain_probability": None,
        "timezone": "Antarctica/McMurdo",
    }


@pytest.mark.parametrize(
    "error",
    [
        URLError("dns failure"),
        TimeoutError("upstream too slow"),
        OSError("connection reset"),
        HTTPError(weather.OPEN_METEO_URL, 500, "boom", {}, None),
        HTTPError(weather.OPEN_METEO_URL, 429, "rate limited", {}, None),
        IncompleteRead(b"truncated"),
    ],
    ids=["urlerror", "timeout", "oserror", "http-500", "http-429", "truncated-body"],
)
def test_weather_provider_failures_return_502(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, error: BaseException
) -> None:
    stub_upstream(monkeypatch, error=error)

    res = client.get("/api/weather", params={"lat": 44.43, "lon": 26.1})

    assert res.status_code == 502
    assert res.json() == {"detail": "Weather provider unavailable"}


def test_weather_malformed_json_returns_502(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    stub_upstream(monkeypatch, body=b"<html>gateway error</html>")

    res = client.get("/api/weather", params={"lat": 44.43, "lon": 26.1})

    assert res.status_code == 502
    assert res.json() == {"detail": "Weather provider unavailable"}


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"daily": None},
        {"timezone": "UTC"},
        {
            "timezone": "UTC",
            "daily": {"time": [], "uv_index_max": [], "precipitation_probability_max": []},
        },
        # The provider changing field types must be a clean 502, not a 500.
        {
            "timezone": "UTC",
            "daily": {"time": [123], "uv_index_max": [1], "precipitation_probability_max": [1]},
        },
        {
            "timezone": "UTC",
            "daily": {
                "time": ["2026-12-12"],
                "uv_index_max": [1],
                "precipitation_probability_max": [{"x": 1}],
            },
        },
        {
            "timezone": "UTC",
            "daily": {
                "time": ["2026-12-12"],
                "uv_index_max": ["abc"],
                "precipitation_probability_max": [1],
            },
        },
    ],
    ids=[
        "empty",
        "daily-null",
        "missing-daily",
        "empty-arrays",
        "numeric-date",
        "rain-object",
        "uv-text",
    ],
)
def test_weather_unexpected_payload_returns_502(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, payload: dict[str, Any]
) -> None:
    stub_upstream(monkeypatch, payload=payload)

    res = client.get("/api/weather", params={"lat": 44.43, "lon": 26.1})

    assert res.status_code == 502
    assert res.json() == {"detail": "Unexpected weather provider response"}


@pytest.mark.parametrize(
    "params",
    [
        {"lat": 91, "lon": 0},
        {"lat": -91, "lon": 0},
        {"lat": 0, "lon": 181},
        {"lat": 0, "lon": -181},
        {"lat": "nan", "lon": 0},
        {"lat": "inf", "lon": 0},
        {"lat": "not-a-number", "lon": 0},
        {"lon": 26.1},
        {"lat": 44.43},
    ],
    ids=[
        "lat-high",
        "lat-low",
        "lon-high",
        "lon-low",
        "nan",
        "inf",
        "text",
        "missing-lat",
        "missing-lon",
    ],
)
def test_weather_rejects_bad_coordinates(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, params: dict[str, Any]
) -> None:
    stub_upstream(monkeypatch, payload=FAKE_PAYLOAD)

    res = client.get("/api/weather", params=params)

    assert res.status_code == 422


def test_weather_rounds_coordinates_so_nearby_requests_share_a_cache_entry(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[tuple[str, float]] = []
    stub_upstream(monkeypatch, payload=FAKE_PAYLOAD, calls=calls)

    assert client.get("/api/weather", params={"lat": 44.4312, "lon": 26.1002}).status_code == 200
    assert client.get("/api/weather", params={"lat": 44.4314, "lon": 26.0998}).status_code == 200
    assert client.get("/api/weather", params={"lat": 44.44, "lon": 26.1}).status_code == 200

    # Two nearby GPS readings collapse into one cell; a distant one is separate.
    assert len(calls) == 2
    assert float(parse_qs(urlparse(calls[0][0]).query)["latitude"][0]) == pytest.approx(44.431)
    assert float(parse_qs(urlparse(calls[0][0]).query)["longitude"][0]) == pytest.approx(26.1)


def test_weather_cache_expires(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[tuple[str, float]] = []
    stub_upstream(monkeypatch, payload=FAKE_PAYLOAD, calls=calls)

    assert client.get("/api/weather", params={"lat": 44.43, "lon": 26.1}).status_code == 200
    assert len(calls) == 1

    key = (44.43, 26.1)
    stale = time.monotonic() - weather.CACHE_TTL_SECONDS - 1
    weather._cache[key] = (stale, FAKE_PAYLOAD)

    assert client.get("/api/weather", params={"lat": 44.43, "lon": 26.1}).status_code == 200
    assert len(calls) == 2


def test_weather_provider_failure_is_not_cached(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[tuple[str, float]] = []
    stub_upstream(monkeypatch, error=URLError("offline"), calls=calls)

    assert client.get("/api/weather", params={"lat": 44.43, "lon": 26.1}).status_code == 502
    assert client.get("/api/weather", params={"lat": 44.43, "lon": 26.1}).status_code == 502
    assert len(calls) == 2


def test_weather_cache_is_bounded(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    stub_upstream(monkeypatch, payload=FAKE_PAYLOAD)
    monkeypatch.setattr(weather, "CACHE_MAX_ENTRIES", 2)

    for lat in (1.0, 2.0, 3.0):
        assert client.get("/api/weather", params={"lat": lat, "lon": 1}).status_code == 200

    assert len(weather._cache) <= 2


def test_uv_levels() -> None:
    assert [weather.uv_level(x) for x in (None, 0, 2.9, 3, 5.9, 6, 7.9, 8, 10.9, 11, 15)] == [
        None, "low", "low", "moderate", "moderate", "high", "high",
        "very high", "very high", "extreme", "extreme",
    ]


def test_weather_does_not_treat_zero_coordinates_as_missing(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """(0, 0) is a valid location, not "no GPS fix" — avoid falsy defaults."""
    calls: list[tuple[str, float]] = []
    stub_upstream(monkeypatch, payload=FAKE_PAYLOAD, calls=calls)

    assert client.get("/api/weather", params={"lat": 0, "lon": 0}).status_code == 200

    query = parse_qs(urlparse(calls[0][0]).query)
    assert float(query["latitude"][0]) == 0
    assert float(query["longitude"][0]) == 0


def test_weather_defaults_to_costinesti(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[tuple[float, float]] = []

    def fake(lat: float, lon: float) -> dict[str, Any]:
        seen.append((lat, lon))
        return FAKE_PAYLOAD

    monkeypatch.setattr(weather, "fetch_open_meteo", fake)
    assert client.get("/api/weather").status_code == 200
    assert seen == [(weather.DEFAULT_LAT, weather.DEFAULT_LON)]
