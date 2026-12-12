"""Wristband (simulated Beach Please API) tests. [TEST x.y] matches the wristband checklist."""

import pathlib
import time
from datetime import UTC, datetime, timedelta

import pytest
from sqlmodel import Session, SQLModel, create_engine, func, select

from shelly_backend import auth as auth_module
from shelly_backend import clock
from shelly_backend import crews as crews_module
from shelly_backend import wristband as wb
from shelly_backend import wristband_mock as mock
from shelly_backend import wristband_sim as sim
from shelly_backend.db import get_session
from shelly_backend.models import ConsumptionTotals, SyncedTransaction, User, Wristband
from shelly_backend.wristband_catalog import CATALOG, CATEGORIES, PRODUCTS
from shelly_backend.wristband_provider import (
    ProviderUnavailable,
    Transaction,
    TxItem,
    get_provider,
)

# 17:00 in Romania on a festival afternoon.
FESTIVAL_AFTERNOON = datetime(2026, 7, 3, 14, 0, tzinfo=UTC)


class FrozenClock:
    def __init__(self) -> None:
        self.now = FESTIVAL_AFTERNOON

    def advance(self, **kwargs: float) -> None:
        self.now += timedelta(**kwargs)


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    auth_module.failed_logins.reset()
    auth_module.signups.reset()
    crews_module.failed_joins.reset()
    wb.link_attempts.reset()
    mock.set_mode("up", messy=False)
    monkeypatch.setattr(wb, "MIN_SYNC_SECONDS", 0)
    monkeypatch.setattr(mock, "PROVIDER_TIMEOUT_SECONDS", 0)
    monkeypatch.setenv("SHELLY_SIM", "1")
    yield
    mock.set_mode("up", messy=False)
    clock.reset()


@pytest.fixture
def frozen(monkeypatch) -> FrozenClock:
    c = FrozenClock()
    monkeypatch.setattr(clock, "now", lambda: c.now)
    return c


class FakeProvider:
    """A provider we control completely: repeats, late deliveries, outages."""

    simulated = True

    def __init__(self) -> None:
        self.txs: list[Transaction] = []
        self.calls = 0
        self.down = False

    def wristband_exists(self, wristband_id: str) -> bool:
        if self.down:
            raise ProviderUnavailable
        return True

    def get_transactions(self, wristband_id: str, since: datetime) -> list[Transaction]:
        self.calls += 1
        if self.down:
            raise ProviderUnavailable
        return [t for t in self.txs if t.wristband_id == wristband_id and t.timestamp >= since]


@pytest.fixture
def fake(client) -> FakeProvider:
    provider = FakeProvider()
    client.app.dependency_overrides[wb.provider_dep] = lambda: provider
    return provider


def tx(tx_id, code, at, product="water", qty=1, kind="purchase", refund_of=None) -> Transaction:
    p = PRODUCTS[product]
    item = TxItem(p.id, p.name_en, p.category, qty, p.price, p.volume_ml, p.alcohol_units)
    return Transaction(tx_id, code, at, kind, "Beach Bar", "Beach", (item,), p.price * qty, refund_of=refund_of)


def db(client) -> Session:
    return next(client.app.dependency_overrides[get_session]())


def user(client, name):
    res = client.post(
        "/api/auth/signup",
        json={"username": name, "password": "beachplease", "is_16_or_older": True},
    )
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['token']}"}


CODE = "BP-K7PQ-M3XA"


def link(client, h, code=CODE):
    return client.post("/api/wristband/link", json={"code": code}, headers=h)


def buy(client, h, product="water", qty=1, **extra):
    res = client.post("/api/sim/purchase", json={"product_id": product, "quantity": qty, **extra}, headers=h)
    assert res.status_code == 200, res.text
    return res.json()


def me(client, h):
    res = client.get("/api/wristband/me", headers=h)
    assert res.status_code == 200, res.text
    return res.json()


def crew_totals(client, h):
    res = client.get("/api/wristband/crew-totals", headers=h)
    assert res.status_code == 200, res.text
    return res.json()


COUNTS = ("water_ml", "soft_drinks_ml", "energy_drinks", "alcoholic_drinks", "alcohol_units",
          "food_items", "merch_items", "purchases", "last_water_at", "last_food_at", "last_alcohol_at")


def counts(totals):
    """The data part of the totals (without sync/clock info)."""
    return {k: totals[k] for k in COUNTS}


def make_crew(client, *headers):
    code = client.post("/api/crew", json={"name": "Plaja"}, headers=headers[0]).json()["invite_code"]
    for h in headers[1:]:
        assert client.post("/api/crew/join", json={"code": code}, headers=h).status_code == 200


# --- 1. separation -------------------------------------------------------------


def test_app_never_imports_the_mock():
    src = pathlib.Path(wb.__file__).read_text(encoding="utf-8")
    assert "wristband_mock" not in src and "wristband_sim" not in src


def test_provider_is_chosen_by_config(client, monkeypatch):
    session = db(client)
    assert get_provider(session).simulated is True  # default: the mock
    monkeypatch.setenv("SHELLY_WRISTBAND_PROVIDER", "beachplease")
    with pytest.raises(RuntimeError, match="Only 'mock' exists"):
        get_provider(session)


def test_responses_say_simulated(client, frozen):
    h = user(client, "ana")
    assert link(client, h).json()["simulated"] is True
    assert me(client, h)["simulated"] is True


# --- 2. data model ---------------------------------------------------------------


def test_catalog_is_complete_and_bilingual(client):
    products = client.get("/api/wristband/catalog").json()
    assert len(products) == len(CATALOG)
    assert {p["category"] for p in products} == set(CATEGORIES)
    for p in products:
        assert p["name_en"] and p["name_ro"] and p["price"] > 0
    water = next(p for p in products if p["id"] == "water")
    assert water["price"] == 1200 and water["volume_ml"] == 500


def test_transaction_looks_like_a_real_payment(client, frozen):
    h = user(client, "ana")
    link(client, h)
    band = buy(client, h, "beer", 2, stand="Beach Bar")
    t = band["recent"][0]
    assert t["id"].startswith("tx_") and t["type"] == "purchase"
    assert t["vendor"] == "Beach Bar" and t["zone"] == "Beach"
    assert t["currency"] == "RON" and t["total"] == 4000
    assert t["timestamp"].startswith("2026-07-03T14:00")
    assert t["items"] == [
        {
            "product_id": "beer",
            "name": "Beer 400 ml",
            "category": "alcohol",
            "quantity": 2,
            "unit_price": 2000,
            "volume_ml": 400,
        }
    ]


def test_no_balances_or_card_data_anywhere(client, frozen):
    h = user(client, "ana")
    link(client, h)
    buy(client, h)
    text = client.get("/api/wristband", headers=h).text + client.get("/api/wristband/me", headers=h).text
    for word in ("balance", "card", "iban"):
        assert word not in text.lower()


# --- linking ---------------------------------------------------------------------


def test_link_accepts_messy_codes_and_rejects_junk(client, frozen):
    h = user(client, "ana")
    assert link(client, h, "BP-HELLO-123").status_code == 422
    res = link(client, h, " bp k7pq-m3xa ")
    assert res.status_code == 200 and res.json()["code"] == CODE


def test_one_band_per_account_and_account_per_band(client, frozen):
    ana, radu = user(client, "ana"), user(client, "radu")
    assert link(client, ana).status_code == 200
    assert link(client, ana, "BP-AAAA-BBBB").status_code == 409
    assert "another account" in link(client, radu).json()["detail"]
    assert client.post("/api/sim/new-wristband", headers=radu).status_code == 200


def test_link_when_provider_is_down(client, fake):
    fake.down = True
    assert link(client, user(client, "ana")).status_code == 503


# --- 3. realistic messiness ------------------------------------------------------


def test_same_transaction_twice_counts_once(client, frozen, fake):  # [TEST 3.1]
    h = user(client, "ana")
    link(client, h)
    water = tx("tx_1", CODE, frozen.now + timedelta(minutes=5))
    frozen.advance(minutes=10)
    fake.txs = [water, water]  # repeated in one delivery...
    assert me(client, h)["water_ml"] == 500
    assert me(client, h)["water_ml"] == 500  # ...and again in the next one
    assert db(client).exec(select(func.count()).select_from(SyncedTransaction)).one() == 1


def test_messy_mock_api_still_counts_right(client, frozen):  # [TEST 3.1, with the mock]
    h = user(client, "ana")
    link(client, h)
    for _ in range(6):
        buy(client, h)
    mock.set_mode("up", messy=True)
    assert me(client, h)["water_ml"] == 3000


def test_late_and_out_of_order_deliveries(client, frozen, fake):  # [TEST 3.2]
    ana, radu = user(client, "ana"), user(client, "radu")
    link(client, ana, "BP-AAAA-AAAA")
    link(client, radu, "BP-BBBB-BBBB")
    early = frozen.now + timedelta(minutes=10)
    late = frozen.now + timedelta(minutes=70)
    frozen.advance(hours=2)
    # Ana's terminal synced on time, in order.
    fake.txs += [tx("a1", "BP-AAAA-AAAA", early, "beer"), tx("a2", "BP-AAAA-AAAA", late, "water")]
    on_time = me(client, ana)
    # Radu's later purchase arrives first; the earlier one shows up late.
    fake.txs.append(tx("b2", "BP-BBBB-BBBB", late, "water"))
    first = me(client, radu)
    fake.txs.append(tx("b1", "BP-BBBB-BBBB", early, "beer"))
    corrected = me(client, radu)
    assert counts(first) != counts(on_time)
    assert counts(corrected) == counts(on_time)


def test_late_delivery_with_the_mock(client, frozen):  # [TEST 3.2, with the mock]
    h = user(client, "ana")
    link(client, h)
    buy(client, h, "water", delay_minutes=30)  # terminal without signal
    assert me(client, h)["water_ml"] == 0
    frozen.advance(minutes=31)
    today = me(client, h)
    assert today["water_ml"] == 500
    assert today["last_water_at"].startswith("2026-07-03T14:00")  # when it was bought, not received


def test_refund_reverses_the_effect(client, frozen):  # [TEST 3.3]
    h = user(client, "ana")
    link(client, h)
    before = counts(me(client, h))
    band = buy(client, h, "beer")
    tx_id = band["recent"][0]["id"]
    assert me(client, h)["alcoholic_drinks"] == 1
    assert client.post("/api/sim/refund", json={"transaction_id": tx_id}, headers=h).status_code == 200
    after = me(client, h)
    assert after["alcoholic_drinks"] == 0 and after["refunds"] == 1
    assert counts(after) == before
    recent = client.get("/api/wristband", headers=h).json()["recent"]
    assert {t["type"] for t in recent} == {"purchase", "refund"}
    assert next(t for t in recent if t["type"] == "purchase")["refunded"] is True
    # Refunding twice, or something that isn't yours, does nothing.
    assert client.post("/api/sim/refund", json={"transaction_id": tx_id}, headers=h).status_code == 404
    assert client.post("/api/sim/refund", json={"transaction_id": "tx_nope"}, headers=h).status_code == 404


def test_refund_arriving_before_its_purchase(client, frozen, fake):  # [TEST 3.3 + 3.2]
    h = user(client, "ana")
    link(client, h)
    at = frozen.now + timedelta(minutes=5)
    frozen.advance(minutes=10)
    before = counts(me(client, h))
    fake.txs.append(tx("r1", CODE, at + timedelta(minutes=1), "beer", kind="refund", refund_of="p1"))
    me(client, h)
    fake.txs.append(tx("p1", CODE, at, "beer"))
    assert counts(me(client, h)) == before


@pytest.mark.parametrize("mode", ["down", "slow"])
def test_provider_down_or_slow_keeps_last_known_state(client, frozen, mode):  # [TEST 3.4]
    h = user(client, "ana")
    link(client, h)
    buy(client, h, "water")
    good = me(client, h)
    assert good["stale"] is False

    mock.set_mode(mode)
    res = client.get("/api/wristband/me", headers=h)
    assert res.status_code == 200  # no crash, no error for the app to spin on
    bad = res.json()
    assert bad["stale"] is True
    assert counts(bad) == counts(good)
    assert bad["last_synced_at"] == good["last_synced_at"]
    assert client.get("/api/wristband", headers=h).json()["stale"] is True


def test_backoff_while_provider_is_down(client, fake):  # [TEST 3.4]
    h = user(client, "ana")
    link(client, h)
    fake.down = True
    calls = fake.calls
    me(client, h)  # fails: next try in 5 s
    for _ in range(5):
        me(client, h)  # answered from our copy, provider not called
    assert fake.calls == calls + 1

    session = db(client)
    band = session.exec(select(Wristband)).one()
    assert band.sync_failures == 1

    def wait_left() -> float:
        session.refresh(band)
        return (band.retry_at.replace(tzinfo=UTC) - datetime.now(UTC)).total_seconds()

    assert 3 < wait_left() <= 5

    def due_now() -> None:
        band.retry_at = datetime.now(UTC) - timedelta(seconds=1)
        session.add(band)
        session.commit()

    due_now()
    me(client, h)  # fails again: waits twice as long
    assert band.sync_failures == 2 and 8 < wait_left() <= 10
    fake.down = False
    due_now()
    assert me(client, h)["stale"] is False  # back up: fresh again


def test_zero_purchases_gives_zeros(client, frozen):  # [TEST 3.5]
    h = user(client, "ana")
    link(client, h)
    totals = me(client, h)
    assert totals["purchases"] == 0 and totals["water_ml"] == 0 and totals["last_water_at"] is None
    assert totals["people"] == 1 and totals["stale"] is False


def test_festival_day_runs_08_to_08(client, frozen):
    h = user(client, "ana")
    frozen.now = datetime(2026, 7, 3, 19, 0, tzinfo=UTC)  # 22:00 in Romania
    link(client, h)
    frozen.now = datetime(2026, 7, 3, 20, 30, tzinfo=UTC)  # 23:30
    buy(client, h, "water")
    frozen.now = datetime(2026, 7, 3, 22, 0, tzinfo=UTC)  # 01:00, still the same festival day
    assert me(client, h)["water_ml"] == 500
    assert me(client, h)["day_started_at"].startswith("2026-07-03T05:00")  # 08:00 EEST
    frozen.now = datetime(2026, 7, 4, 5, 30, tzinfo=UTC)  # 08:30: a new day, fresh start
    assert me(client, h)["water_ml"] == 0  # a new day starts from zero


# --- 6. security and privacy -----------------------------------------------------------


def test_another_users_wristband_is_403(client, frozen):  # [TEST 6.1]
    ana, radu = user(client, "ana"), user(client, "radu")
    link(client, ana, "BP-AAAA-AAAA")
    link(client, radu, "BP-BBBB-BBBB")
    buy(client, ana, "beer")
    assert client.get("/api/wristband/BP-AAAA-AAAA/transactions", headers=radu).status_code == 403
    assert client.get("/api/wristband/BP-ZZZZ-ZZZZ/transactions", headers=radu).status_code == 403
    assert client.get("/api/wristband/bp-aaaa-aaaa/transactions", headers=ana).status_code == 200
    # Simulator actions also only ever touch your own band.
    res = client.post("/api/sim/purchase", json={"product_id": "water", "code": "BP-AAAA-AAAA"}, headers=radu)
    assert res.json()["code"] == "BP-BBBB-BBBB"


def test_crew_sees_totals_not_the_purchases(client, frozen):
    ana, radu, outsider = user(client, "ana"), user(client, "radu"), user(client, "vlad")
    make_crew(client, ana, radu)
    link(client, ana, "BP-AAAA-AAAA")
    link(client, radu, "BP-BBBB-BBBB")
    for _ in range(4):
        buy(client, radu, "beer")
    body = crew_totals(client, ana)
    assert body["people"] == 2 and body["alcoholic_drinks"] == 4
    assert set(body) == set(ConsumptionTotals.model_fields)  # no purchase lists, no names, no per-person numbers
    assert client.get("/api/wristband/BP-BBBB-BBBB/transactions", headers=ana).status_code == 403
    assert client.get("/api/wristband/crew-totals", headers=outsider).status_code == 404


def test_requires_login(client):
    for method, path in [
        ("get", "/api/wristband"),
        ("get", "/api/wristband/me"),
        ("get", "/api/wristband/crew-totals"),
        ("get", "/api/wristband/BP-AAAA-AAAA/transactions"),
        ("post", "/api/wristband/link"),
        ("post", "/api/sim/purchase"),
    ]:
        assert getattr(client, method)(path).status_code == 401, path


def test_deleting_account_forgets_band_and_copies(client, frozen):
    h = user(client, "ana")
    link(client, h)
    buy(client, h)
    res = client.post("/api/auth/delete-account", json={"password": "beachplease"}, headers=h)
    assert res.status_code == 204
    session = db(client)
    assert session.exec(select(func.count()).select_from(Wristband)).one() == 0
    assert session.exec(select(func.count()).select_from(SyncedTransaction)).one() == 0


# --- 7. simulation controls -----------------------------------------------------------


def test_simulator_is_off_outside_dev(client, monkeypatch):
    h = user(client, "ana")
    monkeypatch.delenv("SHELLY_SIM")
    monkeypatch.delenv("SHELLY_DEMO", raising=False)
    assert client.get("/api/sim/status", headers=h).status_code == 404
    for path in ("purchase", "scenario", "clock", "provider", "reset", "refund", "new-wristband"):
        assert client.post(f"/api/sim/{path}", headers=h).status_code == 404, path


def test_scenarios_tell_their_story(client, frozen):
    ana, radu = user(client, "ana"), user(client, "radu")
    make_crew(client, ana, radu)
    link(client, ana, "BP-AAAA-AAAA")
    link(client, radu, "BP-BBBB-BBBB")

    def run(name):
        client.post("/api/sim/reset", json={"scope": "crew"}, headers=ana)
        frozen.advance(hours=4)  # the frozen test clock stands in for the scenario's +4 h
        assert client.post("/api/sim/scenario", json={"name": name}, headers=ana).status_code == 200
        return crew_totals(client, radu)

    hot = run("hot_afternoon")  # everything but water
    assert hot["water_ml"] == 0 and hot["energy_drinks"] == 2 and hot["alcoholic_drinks"] == 2
    night = run("night_out")
    assert night["alcoholic_drinks"] == 16 and night["water_ml"] == 0
    dinner = run("crew_dinner")  # Ana pays for both
    assert dinner["food_items"] == 2 and dinner["soft_drinks_ml"] == 800 and dinner["purchases"] == 1
    assert run("water_round")["water_ml"] == 1000


def test_reset_wipes_a_band(client, frozen):
    h = user(client, "ana")
    link(client, h)
    buy(client, h, "beer", 3)
    assert client.post("/api/sim/reset", json={"scope": "me"}, headers=h).status_code == 200
    after = me(client, h)
    assert after["purchases"] == 0 and after["alcoholic_drinks"] == 0


def test_demo_seed_is_reproducible(frozen):
    def seeded() -> list[tuple]:
        engine = create_engine("sqlite://")
        SQLModel.metadata.create_all(engine)
        with Session(engine) as session:
            auth_module.seed_demo_accounts(session)
            crews_module.seed_demo_crew(session)
            sim.seed_demo_wristbands(session)
            sim.seed_demo_wristbands(session)  # restarting doesn't double it
            vlad = session.exec(select(User).where(User.username == "demo_vlad")).one()
            assert all(b.user_id != vlad.id for b in session.exec(select(Wristband)))
            rows = session.exec(select(mock.MockTransaction)).all()
            return sorted((r.wristband_id, r.timestamp, r.type, r.total) for r in rows)

    first = seeded()
    assert len({r[0] for r in first}) == 4 and len(first) > 20
    assert seeded() == first


def test_time_acceleration():
    clock.reset()
    before = clock.now()
    clock.set_scale(3600)  # 1 real second = 1 festival hour
    time.sleep(0.05)
    assert clock.now() - before >= timedelta(minutes=2)
    clock.skip(2)
    assert clock.now() - before >= timedelta(hours=2)
    clock.reset()
    assert abs((clock.now() - datetime.now(UTC)).total_seconds()) < 1


def test_clock_controls_through_the_api(client):
    h = user(client, "ana")
    res = client.post("/api/sim/clock", json={"scale": 60}, headers=h)
    assert res.status_code == 200 and res.json()["time_scale"] == 60
    assert client.post("/api/sim/clock", json={"scale": 100000}, headers=h).status_code == 422
    assert client.post("/api/sim/clock", json={"reset": True}, headers=h).json()["time_scale"] == 1


# --- 8. delivery ----------------------------------------------------------------------


def test_simulated_purchase_shows_up_immediately(client, frozen, monkeypatch):
    monkeypatch.setattr(wb, "MIN_SYNC_SECONDS", 3600)  # even with a slow sync interval...
    h = user(client, "ana")
    link(client, h)
    buy(client, h, "water")  # ...the simulator syncs right away
    assert me(client, h)["water_ml"] == 500
