"""Daily weather (UV index + rain probability) backed by the free Open-Meteo API."""

import json
import threading
import time
from http.client import HTTPException as HttpClientError
from typing import Annotated, Any
from urllib.parse import urlencode
from urllib.request import urlopen

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
TIMEOUT_SECONDS = 10

# Costinești, Romania (where Beach Please is located)
DEFAULT_LAT = 43.9531
DEFAULT_LON = 28.6358

# Open-Meteo needs no API key, refreshes its forecast every ~15 minutes and
# snaps requests to a 1-11 km grid. Caching for a few minutes per ~110 m cell
# therefore loses no accuracy, but keeps a single backend (and flaky festival
# wifi) from issuing one upstream request per GPS jitter of every phone.
CACHE_TTL_SECONDS = 600
CACHE_MAX_ENTRIES = 256

router = APIRouter(prefix="/weather", tags=["weather"])

_cache: dict[tuple[float, float], tuple[float, dict[str, Any]]] = {}
_cache_lock = threading.Lock()


class DailyWeather(BaseModel):
    date: str
    uv_index: float | None
    uv_level: str | None
    rain_probability: int | None
    timezone: str


def uv_level(uv: float | None) -> str | None:
    """WHO UV index exposure category."""
    if uv is None:
        return None
    if uv < 3:
        return "low"
    if uv < 6:
        return "moderate"
    if uv < 8:
        return "high"
    if uv < 11:
        return "very high"
    return "extreme"


def _request_open_meteo(latitude: float, longitude: float) -> dict[str, Any]:
    query = urlencode(
        {
            "latitude": latitude,
            "longitude": longitude,
            "daily": "uv_index_max,precipitation_probability_max",
            "timezone": "auto",
            "forecast_days": 1,
        }
    )
    try:
        with urlopen(f"{OPEN_METEO_URL}?{query}", timeout=TIMEOUT_SECONDS) as resp:
            return json.load(resp)
    except (OSError, ValueError, HttpClientError) as exc:
        # URLError/HTTPError/socket timeouts are OSErrors, bad JSON is a
        # ValueError and truncated chunked bodies are http.client errors.
        # Never surface a provider hiccup (or flaky festival wifi) as a 500.
        raise HTTPException(status_code=502, detail="Weather provider unavailable") from exc


def fetch_open_meteo(latitude: float, longitude: float) -> dict[str, Any]:
    """Return the provider payload for a location, cached briefly per grid cell."""
    key = (round(latitude, 3), round(longitude, 3))
    now = time.monotonic()
    with _cache_lock:
        hit = _cache.get(key)
        if hit is not None and now - hit[0] < CACHE_TTL_SECONDS:
            return hit[1]

    payload = _request_open_meteo(*key)

    with _cache_lock:
        if len(_cache) >= CACHE_MAX_ENTRIES:
            # Anyone can hit this unauthenticated route with arbitrary
            # coordinates, so the cache must never grow without bound.
            _cache.clear()
        _cache[key] = (now, payload)
    return payload


def parse_daily(payload: dict[str, Any]) -> DailyWeather:
    try:
        daily = payload["daily"]
        uv = daily["uv_index_max"][0]
        rain = daily["precipitation_probability_max"][0]
        return DailyWeather(
            date=daily["time"][0],
            uv_index=uv,
            uv_level=uv_level(uv),
            rain_probability=rain,
            timezone=payload["timezone"],
        )
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        # ValueError also covers pydantic's ValidationError when the provider
        # starts returning a different shape (e.g. a numeric date).
        raise HTTPException(status_code=502, detail="Unexpected weather provider response") from exc


@router.get("", response_model=DailyWeather)
def get_weather(
    lat: Annotated[float | None, Query(ge=-90, le=90)] = None,
    lon: Annotated[float | None, Query(ge=-180, le=180)] = None,
) -> DailyWeather:
    """Today's max UV index and max rain probability (%) for a location.

    Both coordinates are optional and default to Costinești, where Beach Please
    takes place, so the app can show weather before it has a GPS fix. Passing
    only one of them is a client bug: silently mixing a real latitude with the
    festival's longitude would show weather for the wrong place.

    `timezone=auto` makes Open-Meteo pick the location's timezone and return
    today's local date, so the answer does not depend on the server's clock.
    """
    if (lat is None) != (lon is None):
        raise HTTPException(status_code=422, detail="Pass both lat and lon, or neither")
    if lat is None or lon is None:
        lat, lon = DEFAULT_LAT, DEFAULT_LON
    return parse_daily(fetch_open_meteo(lat, lon))
