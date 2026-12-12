"""SIMULATED Beach Please cashless system. Not real payments, not real data.

This stands in for the festival's own servers. Its tables (prefixed `mock_bp_`)
are "their" database; our app only reads them through `MockProvider`, the same
way it would read the real API, and never imports anything else from here.

It behaves like a real payment system on a bad festival network when asked to
(`set_mode`): down, slow, or "messy" (repeats transactions and returns them out
of order). Purchases can be backdated or delivered late, like a terminal that
only syncs when it gets signal. There are no balances or card data at all:
top-ups are just transactions.
"""

import random
import secrets
import time
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import JSON, Column
from sqlmodel import Field, Session, SQLModel, col, delete, select

from . import clock
from .wristband_catalog import PRODUCTS, STANDS_BY_NAME, Product, Stand, stand_for
from .wristband_provider import PROVIDER_TIMEOUT_SECONDS, ProviderUnavailable, Transaction, TxItem


class MockTransaction(SQLModel, table=True):
    __tablename__ = "mock_bp_transaction"

    id: str = Field(primary_key=True)
    wristband_id: str = Field(index=True)
    timestamp: datetime = Field(index=True)  # when the band was tapped
    visible_at: datetime  # when the terminal synced, i.e. when the API starts returning it
    type: str
    vendor: str
    zone: str
    items: list[dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON))
    total: int
    currency: str = "RON"
    refund_of: str | None = None


# --- how the fake API behaves right now (changed from the simulator) -----------

_mode = "up"  # "up" | "down" | "slow"
_messy = False


def set_mode(mode: str, messy: bool | None = None) -> None:
    global _mode, _messy
    _mode = mode
    if messy is not None:
        _messy = messy


def mode() -> tuple[str, bool]:
    return _mode, _messy


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)  # SQLite drops the timezone


def _to_transaction(row: MockTransaction) -> Transaction:
    return Transaction(
        id=row.id,
        wristband_id=row.wristband_id,
        timestamp=_utc(row.timestamp),
        type=row.type,
        vendor=row.vendor,
        zone=row.zone,
        items=tuple(TxItem(**item) for item in row.items),
        total=row.total,
        currency=row.currency,
        refund_of=row.refund_of,
    )


class MockProvider:
    simulated = True

    def __init__(self, session: Session) -> None:
        self.session = session

    def _network(self) -> None:
        if _mode == "down":
            raise ProviderUnavailable("Beach Please API is down (simulated)")
        if _mode == "slow":
            time.sleep(PROVIDER_TIMEOUT_SECONDS)
            raise ProviderUnavailable("Beach Please API timed out (simulated)")

    def wristband_exists(self, wristband_id: str) -> bool:
        self._network()
        return True  # every well-formed code is a band the fake festival has sold

    def get_transactions(self, wristband_id: str, since: datetime) -> list[Transaction]:
        self._network()
        stmt = select(MockTransaction).where(
            MockTransaction.wristband_id == wristband_id,
            col(MockTransaction.timestamp) >= since,
            col(MockTransaction.visible_at) <= clock.now(),
        )
        result = [_to_transaction(row) for row in self.session.exec(stmt)]
        if _messy:  # what a flaky real API does: repeats and shuffles
            rng = random.Random(len(result))
            result += [tx for tx in result if rng.random() < 0.4]
            rng.shuffle(result)
        return result


# --- the festival's side: tapping, refunding -------------------------------------


def _new_id() -> str:
    return "tx_" + secrets.token_hex(8)


def record_purchase(
    session: Session,
    wristband_id: str,
    lines: list[tuple[Product, int]],
    stand: Stand | None = None,
    at: datetime | None = None,
    delay: timedelta = timedelta(0),
) -> MockTransaction:
    """A tap at a bar or food stand. `at` backdates it, `delay` makes it arrive late."""
    tapped = at or clock.now()
    stand = stand or stand_for(lines[0][0])
    row = MockTransaction(
        id=_new_id(),
        wristband_id=wristband_id,
        timestamp=tapped,
        visible_at=tapped + delay,
        type="purchase",
        vendor=stand.name,
        zone=stand.zone,
        items=[
            {
                "product_id": p.id,
                "name": p.name_en,
                "category": p.category,
                "quantity": qty,
                "unit_price": p.price,
                "volume_ml": p.volume_ml,
                "alcohol_units": p.alcohol_units,
            }
            for p, qty in lines
        ],
        total=sum(p.price * qty for p, qty in lines),
    )
    session.add(row)
    return row


def record_top_up(session: Session, wristband_id: str, amount: int, at: datetime | None = None) -> None:
    tapped = at or clock.now()
    stand = STANDS_BY_NAME["Camping Shop"]
    session.add(
        MockTransaction(
            id=_new_id(),
            wristband_id=wristband_id,
            timestamp=tapped,
            visible_at=tapped,
            type="top-up",
            vendor="Top-up point",
            zone=stand.zone,
            items=[],
            total=amount,
        )
    )


def refund(session: Session, wristband_id: str, tx_id: str) -> MockTransaction | None:
    """The bar undoes a purchase (wrong order, spilled drink). None if there's nothing to undo."""
    original = session.get(MockTransaction, tx_id)
    if original is None or original.wristband_id != wristband_id or original.type != "purchase":
        return None
    already = session.exec(select(MockTransaction).where(MockTransaction.refund_of == tx_id)).first()
    if already:
        return None
    now = clock.now()
    row = MockTransaction(
        id=_new_id(),
        wristband_id=wristband_id,
        timestamp=now,
        visible_at=now,
        type="refund",
        vendor=original.vendor,
        zone=original.zone,
        items=list(original.items),
        total=original.total,
        refund_of=original.id,
    )
    session.add(row)
    return row


def wipe(session: Session, wristband_ids: list[str]) -> None:
    session.exec(delete(MockTransaction).where(col(MockTransaction.wristband_id).in_(wristband_ids)))  # type: ignore[call-overload]


def product(product_id: str) -> Product | None:
    return PRODUCTS.get(product_id)
