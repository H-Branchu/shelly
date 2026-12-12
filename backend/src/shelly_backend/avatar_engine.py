"""Shelly's state from its vitals: the server's copy of src/shelly/avatarEngine.ts.

The crew shares one Shelly, so the server decides its state once and every
phone draws that answer: same health, same mood, same status line on every
screen. The phone keeps its own copy only to draw Shelly with no signal.

Both copies must agree. tests/fixtures/avatar-cases.json holds inputs with the
answer the TypeScript engine gives; bun test and pytest both check against it,
so changing one engine without the other fails CI.
"""

import math
from dataclasses import dataclass, field

SURVIVAL_THRESHOLD = 60
MIN_HEALTH_FLOOR = 5
BUFF_DURATION_MS = 60 * 60 * 1000
CRASH_DURATION_MS = 15 * 60 * 1000
TOO_DRUNK_DRINKS = 3
SLEEP_DEPRIVED_HOURS = 4


@dataclass(frozen=True)
class VitalsInput:
    uv_index: float
    uv_exposure_minutes: float
    in_shade: bool
    water_purchases: float
    minutes_since_last_water: float
    food_recent: float
    crew_split_minutes: float
    energy_at_ms: int | None
    alcohol_at_ms: int | None
    now_ms: int
    ever_dropped_below_threshold: bool = False
    # Alcohol in the last 2 hours (the phone counts it) and last night's sleep
    # (None: the phone can't tell, which changes nothing).
    alcohol_recent: float = 0
    sleep_hours: float | None = None


@dataclass
class Evaluation:
    base_state: str
    health_percent: int
    above_threshold: bool
    early_ticket_eligible: bool
    active_buffs: list[str] = field(default_factory=list)
    active_nerfs: list[str] = field(default_factory=list)
    conditions: list[str] = field(default_factory=list)
    buff_remaining_min: int | None = None
    crash_remaining_min: int | None = None
    status_code: str = "thriving"


def _js_round(x: float) -> int:
    """Math.round: halves go up (Python's round() goes to even)."""
    return math.floor(x + 0.5)


def _drink_phase(consumed_at_ms: int | None, now_ms: int) -> tuple[str, int]:
    if consumed_at_ms is None:
        return "none", 0
    elapsed = now_ms - consumed_at_ms
    if elapsed < 0:
        return "none", 0
    if elapsed < BUFF_DURATION_MS:
        return "buff", max(1, math.ceil((BUFF_DURATION_MS - elapsed) / 60_000))
    if elapsed < BUFF_DURATION_MS + CRASH_DURATION_MS:
        return "crash", max(1, math.ceil((BUFF_DURATION_MS + CRASH_DURATION_MS - elapsed) / 60_000))
    return "none", 0


def evaluate(v: VitalsInput) -> Evaluation:
    health = 92.0
    conditions: list[str] = []
    buffs: list[str] = []
    nerfs: list[str] = []

    sunburnt = v.uv_index >= 6 and v.uv_exposure_minutes >= 45 and not v.in_shade
    if sunburnt:
        conditions.append("sunburnt")
        health -= 22

    dehydrated = v.water_purchases <= 0 or v.minutes_since_last_water >= 90
    if dehydrated:
        conditions.append("dehydrated")
        health -= 24
    else:
        health += min(8, v.water_purchases * 2)

    stuffed = v.food_recent >= 3
    if stuffed:
        conditions.append("stuffed")
        health -= 6

    crew_split = v.crew_split_minutes > 30
    if crew_split:
        conditions.append("crew_split")
        health -= 20

    energy, energy_left = _drink_phase(v.energy_at_ms, v.now_ms)
    if energy == "buff":
        buffs.append("energy_boost")
        health += 15
    elif energy == "crash":
        nerfs.append("energy_crash")
        health -= 18

    alcohol, alcohol_left = _drink_phase(v.alcohol_at_ms, v.now_ms)
    too_drunk = alcohol == "buff" and v.alcohol_recent >= TOO_DRUNK_DRINKS
    if too_drunk:
        nerfs.append("too_drunk")
        health -= 12
    elif alcohol == "buff":
        buffs.append("alcohol_buzz")
        health += 6
    elif alcohol == "crash":
        nerfs.append("alcohol_crash")
        health -= 15

    sleep_deprived = v.sleep_hours is not None and v.sleep_hours < SLEEP_DEPRIVED_HOURS
    if sleep_deprived:
        conditions.append("sleep_deprived")
        health -= 14

    percent = max(MIN_HEALTH_FLOOR, min(100, _js_round(health)))
    above = percent >= SURVIVAL_THRESHOLD

    base, status = "idle", "thriving"
    if percent < 25:
        base, status = "low_health", "low_health"
    elif energy == "buff":
        base, status = "hyper", "hyper_wings"
    elif too_drunk:
        base, status = "drunk", "too_drunk"
    elif alcohol == "buff":
        base, status = "drunk", "alcohol_buzz"
    elif energy == "crash":
        base, status = "sleepy", "energy_crash"
    elif alcohol == "crash":
        base, status = "sleepy", "alcohol_crash"
    elif sunburnt:
        base, status = "sunburnt", "sunburnt"
    elif dehydrated:
        base, status = "dry", "dehydrated"
    elif sleep_deprived:
        base, status = "sleepy", "sleep_deprived"
    elif crew_split:
        base, status = "sad", "crew_split"
    elif stuffed:
        base, status = "fat", "stuffed"

    buff_left = (
        energy_left if energy == "buff" else alcohol_left if alcohol == "buff" and not too_drunk else None
    )
    crash_left = (
        energy_left if energy == "crash" else alcohol_left if alcohol == "crash" or too_drunk else None
    )

    return Evaluation(
        base_state=base,
        health_percent=percent,
        above_threshold=above,
        early_ticket_eligible=above and not v.ever_dropped_below_threshold,
        active_buffs=buffs,
        active_nerfs=nerfs,
        conditions=conditions,
        buff_remaining_min=buff_left,
        crash_remaining_min=crash_left,
        status_code=status,
    )
