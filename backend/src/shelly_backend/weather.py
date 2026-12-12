"""Daily weather (UV index + rain probability) backed by the free Open-Meteo API."""

import json
from typing import Annotated, Any
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import urlopen

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
TIMEOUT_SECONDS = 10

router = APIRouter(prefix="/weather", tags=["weather"])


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


def fetch_open_meteo(latitude: float, longitude: float) -> dict[str, Any]:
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
    except (URLError, TimeoutError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Weather provider unavailable") from exc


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
    except (KeyError, IndexError, TypeError) as exc:
        raise HTTPException(status_code=502, detail="Unexpected weather provider response") from exc


@router.get("", response_model=DailyWeather)
def get_weather(
    lat: Annotated[float, Query(ge=-90, le=90)],
    lon: Annotated[float, Query(ge=-180, le=180)],
) -> DailyWeather:
    """Today's max UV index and max rain probability (%) for a location."""
    return parse_daily(fetch_open_meteo(lat, lon))
