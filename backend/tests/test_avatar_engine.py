"""The server's Shelly engine must give the phone engine's answers.

tests/fixtures/avatar-cases.json is generated from src/shelly/avatarEngine.ts
and checked by bun test too (tests/avatarEngineParity.test.ts).
"""

import json
from pathlib import Path
from typing import Any

import pytest

from shelly_backend.avatar_engine import VitalsInput, evaluate

CASES = json.loads(
    (Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "avatar-cases.json").read_text(
        encoding="utf-8"
    )
)


def _input(raw: dict[str, Any]) -> VitalsInput:
    return VitalsInput(
        uv_index=raw["uvIndex"],
        uv_exposure_minutes=raw["uvExposureMinutes"],
        in_shade=raw["inShade"],
        water_purchases=raw["waterPurchases"],
        minutes_since_last_water=raw["minutesSinceLastWater"],
        food_recent=raw["foodPurchasesRecent"],
        crew_split_minutes=raw["crewSplitMinutes"],
        energy_at_ms=raw["energyDrinkAtMs"],
        alcohol_at_ms=raw["alcoholDrinkAtMs"],
        now_ms=raw["nowMs"],
        ever_dropped_below_threshold=raw.get("everDroppedBelowThreshold", False),
        alcohol_recent=raw.get("alcoholDrinksRecent", 0),
        sleep_hours=raw.get("sleepHours"),
    )


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_matches_the_phone_engine(case: dict[str, Any]) -> None:
    got = evaluate(_input(case["input"]))
    want = case["expected"]
    assert {
        "baseState": got.base_state,
        "healthPercent": got.health_percent,
        "isAlive": True,
        "aboveThreshold": got.above_threshold,
        "earlyTicketEligible": got.early_ticket_eligible,
        "activeBuffs": got.active_buffs,
        "activeNerfs": got.active_nerfs,
        "conditions": got.conditions,
        "buffRemainingMin": got.buff_remaining_min,
        "crashRemainingMin": got.crash_remaining_min,
        "statusCode": got.status_code,
    } == want
