"""The boundary between our app and Beach Please's cashless (wristband) system.

The app only ever talks to a `WristbandProvider`. Today the only provider is the
simulated one in `wristband_mock.py`; when Beach Please gives us a real API we
write a `BeachPleaseProvider` with the same two methods and set
SHELLY_WRISTBAND_PROVIDER. Nothing else changes.
"""

import os
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from sqlmodel import Session

# The app gives up on a provider call after this long and uses what it already has.
PROVIDER_TIMEOUT_SECONDS = 2.0


@dataclass(frozen=True)
class TxItem:
    product_id: str
    name: str
    category: str  # one of wristband_catalog.CATEGORIES
    quantity: int
    unit_price: int  # bani
    volume_ml: int = 0  # per unit, drinks only
    alcohol_units: float = 0.0  # per unit


@dataclass(frozen=True)
class Transaction:
    id: str  # the provider's id: the same purchase always has the same id
    wristband_id: str
    timestamp: datetime  # UTC, when the wristband was tapped (not when we received it)
    type: str  # "purchase" | "refund" | "top-up"
    vendor: str
    zone: str
    items: tuple[TxItem, ...]
    total: int  # bani
    currency: str = "RON"
    refund_of: str | None = None  # refunds point at the purchase they undo


class ProviderUnavailable(Exception):
    """Down, timed out, or answering nonsense. The app keeps going with what it has."""


class WristbandProvider(Protocol):
    simulated: bool

    def wristband_exists(self, wristband_id: str) -> bool:
        """Raises ProviderUnavailable if it can't tell right now."""
        ...

    def get_transactions(self, wristband_id: str, since: datetime) -> list[Transaction]:
        """Every transaction tapped at or after `since` that the provider knows about now.

        Like a real payment system it may repeat a transaction, return them out of
        order, or deliver one hours late (terminals sync when they get signal).
        Raises ProviderUnavailable when down or slower than PROVIDER_TIMEOUT_SECONDS.
        """
        ...


def provider_name() -> str:
    return os.environ.get("SHELLY_WRISTBAND_PROVIDER", "mock")


def get_provider(session: Session) -> WristbandProvider:
    name = provider_name()
    if name == "mock":
        from .wristband_mock import MockProvider

        return MockProvider(session)
    raise RuntimeError(
        f"Unknown SHELLY_WRISTBAND_PROVIDER {name!r}. Only 'mock' exists until Beach Please gives us an API."
    )
