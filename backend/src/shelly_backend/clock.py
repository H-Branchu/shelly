"""Festival time.

Two things the rest of the backend needs from a clock:
- A "festival day" that doesn't end at midnight: the party runs past 00:00, so a
  day is 08:00 to 08:00 Romanian time and stats never reset mid-party.
- Time acceleration for the live demo (e.g. 1 real minute = 1 festival hour), so
  hours of festival purchases can play out in a 3-minute pitch. Only the
  simulator can change it; normally it runs at real speed.
"""

import time
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

FESTIVAL_TZ = ZoneInfo("Europe/Bucharest")
DAY_STARTS_AT_HOUR = 8

# festival time = _anchor_festival + (real time - _anchor_real) * _scale
_scale = 1.0
_anchor_real = time.time()
_anchor_festival = _anchor_real


def now() -> datetime:
    return datetime.fromtimestamp(_anchor_festival + (time.time() - _anchor_real) * _scale, UTC)


def scale() -> float:
    return _scale


def set_scale(new_scale: float) -> None:
    """Change the speed from this moment on (time never jumps when you change it)."""
    global _scale, _anchor_real, _anchor_festival
    current = now().timestamp()
    _anchor_real, _anchor_festival, _scale = time.time(), current, new_scale


def skip(hours: float) -> None:
    """Jump festival time forward."""
    global _anchor_festival
    _anchor_festival += hours * 3600


def reset() -> None:
    global _scale, _anchor_real, _anchor_festival
    _scale, _anchor_real = 1.0, time.time()
    _anchor_festival = _anchor_real


def festival_day_start(at: datetime) -> datetime:
    """08:00 Romanian time on the festival day `at` belongs to (01:00 belongs to yesterday)."""
    local = at.astimezone(FESTIVAL_TZ)
    start = local.replace(hour=DAY_STARTS_AT_HOUR, minute=0, second=0, microsecond=0)
    if local < start:
        start = (local - timedelta(days=1)).replace(
            hour=DAY_STARTS_AT_HOUR, minute=0, second=0, microsecond=0
        )
    return start.astimezone(UTC)
