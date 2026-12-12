from datetime import UTC, datetime

import re

from typing import Any

from pydantic import field_validator
from sqlalchemy import JSON, Column, UniqueConstraint
from sqlmodel import Field, SQLModel

USERNAME_RE = re.compile(r"^[A-Za-z0-9_.]+$")


class Greeting(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    message: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class GreetingCreate(SQLModel):
    name: str = Field(min_length=1, max_length=100)


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    display_name: str
    password_hash: str
    avatar_url: str | None = Field(default=None)
    is_demo: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class AuthToken(SQLModel, table=True):
    token: str = Field(primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    expires_at: datetime


class UserPublic(SQLModel):
    id: int
    username: str
    display_name: str
    avatar_url: str | None = None


class SignupRequest(SQLModel):
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=6, max_length=128)
    display_name: str | None = Field(default=None, max_length=50)
    # Romania's digital consent age is 16 (GDPR art. 8).
    is_16_or_older: bool

    @field_validator("username", mode="before")
    @classmethod
    def strip_username(cls, v: object) -> object:
        """Trim before the length check, so "  a  " is rejected as too short."""
        return v.strip() if isinstance(v, str) else v

    @field_validator("username")
    @classmethod
    def username_chars(cls, v: str) -> str:
        if not USERNAME_RE.match(v):
            raise ValueError("Use only letters, numbers, dots and underscores")
        return v

    @field_validator("is_16_or_older")
    @classmethod
    def must_be_16(cls, v: bool) -> bool:
        if not v:
            raise ValueError("You must be 16 or older to use Shelly")
        return v


class LoginRequest(SQLModel):
    username: str = Field(min_length=1, max_length=30)
    password: str = Field(min_length=1, max_length=128)


class DeleteAccountRequest(SQLModel):
    password: str = Field(min_length=1, max_length=128)


class UpdateAvatarRequest(SQLModel):
    avatar_url: str = Field(min_length=1, max_length=500)

    @field_validator("avatar_url")
    @classmethod
    def valid_avatar_url(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned.startswith("https://api.dicebear.com/"):
            raise ValueError("Avatar URL must use https://api.dicebear.com/")
        return cleaned


class AuthResponse(SQLModel):
    token: str
    user: UserPublic


class Notification(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    client_id: str = Field(index=True)
    title: str
    body: str
    delivered: bool = Field(default=False, index=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class NotificationCreate(SQLModel):
    client_id: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=1000)

    @field_validator("client_id", "title", "body", mode="before")
    @classmethod
    def strip_text(cls, v: object) -> object:
        """Trim before the length check, so whitespace-only text is rejected."""
        return v.strip() if isinstance(v, str) else v


# --- battery ---------------------------------------------------------------------


class BatteryReading(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    # Readings are private: every query filters by this, derived from the token.
    user_id: int = Field(foreign_key="user.id", index=True)
    device_name: str = Field(min_length=1, max_length=100, index=True)
    level: int = Field(ge=0, le=100)
    charging: bool = Field(default=False)
    note: str = Field(default="", max_length=250)
    recorded_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class BatteryReadingCreate(SQLModel):
    device_name: str = Field(min_length=1, max_length=100)
    level: int = Field(ge=0, le=100)
    charging: bool = False
    note: str = Field(default="", max_length=250)

    @field_validator("device_name", "note", mode="before")
    @classmethod
    def strip_text(cls, v: object) -> object:
        """Trim before the length check, so "   " is rejected as too short."""
        return v.strip() if isinstance(v, str) else v


class BatteryReadingOut(SQLModel):
    """What the app sees. `user_id` stays server-side: it is always the caller's."""

    id: int
    device_name: str
    level: int
    charging: bool
    note: str
    recorded_at: datetime


# --- crews -----------------------------------------------------------------------


class Crew(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    owner_id: int = Field(foreign_key="user.id", index=True)
    invite_code: str = Field(index=True, unique=True)
    invite_expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class CrewMember(SQLModel, table=True):
    # Both limits are enforced by the database, not just by code, so two requests
    # racing each other can't break them:
    # - user_id is the primary key: a user is in at most one crew.
    # - (crew_id, seat) is unique and seats go 0..MAX_CREW_SIZE-1: two people
    #   grabbing the last free seat at the same moment can't both get in.
    __table_args__ = (UniqueConstraint("crew_id", "seat"),)

    user_id: int = Field(foreign_key="user.id", primary_key=True)
    crew_id: int = Field(foreign_key="crew.id", index=True)
    seat: int
    joined_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class CrewCreate(SQLModel):
    name: str = Field(min_length=1, max_length=40)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        # Trim, collapse whitespace and drop control characters. Emoji and
        # diacritics are fine. React escapes text, so "<script>" shows as text.
        v = " ".join("".join(ch for ch in v if ch.isprintable()).split())
        if not v:
            raise ValueError("Give your crew a name")
        return v


class CrewJoin(SQLModel):
    code: str = Field(min_length=4, max_length=200)  # a pasted invite link works too


class CrewMemberOut(SQLModel):
    id: int
    username: str
    display_name: str
    avatar_url: str | None = None
    is_owner: bool
    joined_at: datetime


class CrewOut(SQLModel):
    id: int
    name: str
    owner_id: int
    invite_code: str
    invite_expires_at: datetime
    max_size: int
    members: list[CrewMemberOut]


# --- live crew locations ---------------------------------------------------------


class UserLocation(SQLModel, table=True):
    user_id: int = Field(foreign_key="user.id", primary_key=True)
    lat: float
    lon: float
    accuracy: float | None = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class LocationUpdate(SQLModel):
    lat: float = Field(ge=-90.0, le=90.0)
    lon: float = Field(ge=-180.0, le=180.0)
    accuracy: float | None = Field(default=None, ge=0.0)


class CrewMemberLocationOut(SQLModel):
    user_id: int
    username: str
    display_name: str
    lat: float
    lon: float
    accuracy: float | None = None
    updated_at: datetime


# --- realtime stats --------------------------------------------------------------


class UserStats(SQLModel, table=True):
    """Latest synced stats for one user, upserted by POST /api/stats.

    One row per user: the phone pushes whatever native features it has
    (steps, sleep, water) and the server keeps the newest values.
    """

    user_id: int = Field(primary_key=True, foreign_key="user.id")
    steps: int = 0
    sleep_hours: float = 0.0
    water_ml: int = 0
    # Today's wristband tallies (festival day, 08:00 to 08:00).
    energy_drinks: int = 0
    alcoholic_drinks: int = 0
    alcohol_units: float = 0.0
    food_items: int = 0
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class StatsConsent(SQLModel, table=True):
    """Explicit opt-in for the realtime stats table. No row = not sharing.

    Privacy by default: a user's stats stay invisible to everyone else until
    they flip the switch on the settings page.
    """

    user_id: int = Field(primary_key=True, foreign_key="user.id")
    shared: bool = False
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class StatsUpdate(SQLModel):
    """A stats sync. `None` means "this client has no new value", so a phone
    that only knows its steps never zeroes out the user's sleep."""

    steps: int | None = Field(default=None, ge=0)
    sleep_hours: float | None = Field(default=None, ge=0, le=24)
    water_ml: int | None = Field(default=None, ge=0)
    energy_drinks: int | None = Field(default=None, ge=0)
    alcoholic_drinks: int | None = Field(default=None, ge=0)
    alcohol_units: float | None = Field(default=None, ge=0)
    food_items: int | None = Field(default=None, ge=0)


class ConsentUpdate(SQLModel):
    shared: bool


class StatsRow(SQLModel):
    """One row of the realtime table (only users who opted in)."""

    user_id: int
    username: str
    display_name: str
    steps: int
    sleep_hours: float
    water_ml: int
    energy_drinks: int = 0
    alcoholic_drinks: int = 0
    alcohol_units: float = 0.0
    food_items: int = 0
    updated_at: datetime
# --- crew alerts -------------------------------------------------------------------

ALERT_KINDS = ("sos", "water", "on_stage", "meet_up")
ALERT_ID_RE = re.compile(r"^[A-Za-z0-9-]{8,64}$")


class CrewAlert(SQLModel, table=True):
    """One tap on an alert button. The id comes from the phone, so an alert that
    is retried after a signal drop is recognised and never sent twice."""

    id: str = Field(primary_key=True, max_length=64)
    sender_id: int = Field(foreign_key="user.id", index=True)
    crew_id: int = Field(index=True)
    kind: str
    pressed_at: datetime
    sent_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    sent_to: int = 0
    status: str  # sent | expired | duplicate


class AlertCreate(SQLModel):
    id: str = Field(min_length=8, max_length=64)
    kind: str
    # When the button was pressed. Alerts wait on the phone while there's no
    # signal, so this can be minutes before the request arrives.
    pressed_at: datetime | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    accuracy_m: float | None = Field(default=None, ge=0, le=100_000)
    # When that location was taken: if GPS fails, an SOS sends your last known one.
    located_at: datetime | None = None

    @field_validator("id")
    @classmethod
    def check_id(cls, v: str) -> str:
        if not ALERT_ID_RE.match(v):
            raise ValueError("Invalid alert id")
        return v

    @field_validator("kind")
    @classmethod
    def check_kind(cls, v: str) -> str:
        if v not in ALERT_KINDS:
            raise ValueError(f"kind must be one of {', '.join(ALERT_KINDS)}")
        return v


class AlertOut(SQLModel):
    id: str
    kind: str
    # sent: your crew was notified. expired: it waited too long for signal and
    # is no longer useful. duplicate: you sent the same alert a moment ago.
    status: str
    sent_to: int
    pressed_at: datetime
    sent_at: datetime


# --- crew meetup ----------------------------------------------------------------


class CrewMeetup(SQLModel, table=True):
    """One shared meetup pin per crew so everyone can find the same spot."""

    crew_id: int = Field(foreign_key="crew.id", primary_key=True)
    set_by_id: int
    set_by_name: str
    label: str
    note: str = ""
    lat: float
    lon: float
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class CrewMeetupUpdate(SQLModel):
    label: str = Field(min_length=1, max_length=80)
    note: str = Field(default="", max_length=160)
    lat: float = Field(ge=-90.0, le=90.0)
    lon: float = Field(ge=-180.0, le=180.0)

    @field_validator("label", "note", mode="before")
    @classmethod
    def clean_text(cls, v: object) -> object:
        if not isinstance(v, str):
            return v
        return " ".join("".join(ch for ch in v if ch.isprintable()).split())


class CrewMeetupOut(SQLModel):
    label: str
    note: str
    lat: float
    lon: float
    set_by_name: str
    updated_at: datetime

# --- shared crew Shelly (see crew_avatar.py) -------------------------------------


class AvatarVitals(SQLModel, table=True):
    """One person's own Shelly inputs, as their phone last reported them.

    The crew's shared Shelly is the average of these, so every phone in the
    crew draws the same avatar."""

    user_id: int = Field(primary_key=True, foreign_key="user.id")
    uv_index: float = 0.0
    uv_exposure_minutes: int = 0
    in_shade: bool = False
    water_purchases: int = 0
    minutes_since_last_water: int = 0
    food_recent: int = 0
    # Festival-clock milliseconds, like the phone's own vitals.
    energy_at_ms: int | None = None
    alcohol_at_ms: int | None = None
    # Alcohol in the last 2 hours, and last night's sleep (None: unknown).
    alcohol_recent: int = 0
    sleep_hours: float | None = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class CrewProximity(SQLModel, table=True):
    """Since when the crew has been apart (null = together, or not enough
    people sharing their location to tell)."""

    crew_id: int = Field(primary_key=True, foreign_key="crew.id")
    apart_since: datetime | None = None
    spread_m: int | None = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class CrewShelly(SQLModel, table=True):
    """The crew's one Shelly as the server last worked it out (avatar_engine.py).

    Keeps the crew's running stat amounts (the average of every member's own
    inputs) and the state they lead to, so every phone draws the same Shelly
    and early access stays honest across phones."""

    crew_id: int = Field(primary_key=True, foreign_key="crew.id")
    uv_index: float = 0.0
    uv_exposure_minutes: int = 0
    in_shade: bool = False
    water_purchases: int = 0
    minutes_since_last_water: int = 0
    food_recent: int = 0
    crew_split_minutes: int = 0
    energy_at_ms: int | None = None
    alcohol_at_ms: int | None = None
    alcohol_recent: int = 0
    sleep_hours: float | None = None
    members_reporting: int = 0
    health_percent: int = 0
    base_state: str = "idle"
    status_code: str = "thriving"
    # Once the crew's Shelly dips under the threshold, early access is gone for
    # good (same rule as the phone's everDroppedBelowThreshold).
    ever_below_threshold: bool = False
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class AvatarVitalsUpdate(SQLModel):
    uv_index: float = Field(ge=0, le=15)
    uv_exposure_minutes: int = Field(ge=0, le=100_000)
    in_shade: bool
    water_purchases: int = Field(ge=0, le=1_000)
    minutes_since_last_water: int = Field(ge=0, le=100_000)
    food_recent: int = Field(ge=0, le=1_000)
    energy_at_ms: int | None = Field(default=None, ge=0)
    alcohol_at_ms: int | None = Field(default=None, ge=0)
    # Optional, so phones on an older build keep reporting without them.
    alcohol_recent: int = Field(default=0, ge=0, le=100)
    sleep_hours: float | None = Field(default=None, ge=0, le=24)


class SharedVitalsOut(SQLModel):
    uv_index: float
    uv_exposure_minutes: int
    in_shade: bool
    water_purchases: int
    minutes_since_last_water: int
    food_recent: int
    energy_at_ms: int | None
    alcohol_at_ms: int | None
    alcohol_recent: int = 0
    sleep_hours: float | None = None


class CrewTotalsOut(SQLModel):
    """Summed over crewmates who opted in to the stats table, never anyone else."""

    steps: int
    water_ml: int
    members_counted: int


class ShellyStateOut(SQLModel):
    """What every phone in the crew draws (same fields as AvatarEvaluation on the phone)."""

    base_state: str
    health_percent: int
    above_threshold: bool
    early_ticket_eligible: bool
    active_buffs: list[str]
    active_nerfs: list[str]
    conditions: list[str]
    buff_remaining_min: int | None
    crash_remaining_min: int | None
    status_code: str


class CrewAvatarOut(SQLModel):
    vitals: SharedVitalsOut | None  # null until someone in the crew reports
    state: ShellyStateOut | None  # null until someone in the crew reports
    members_reporting: int
    crew_size: int
    crew_split_minutes: int
    apart_since: datetime | None
    spread_m: int | None
    members_located: int
    totals: CrewTotalsOut


# --- Beach Please wristbands: our side (see wristband.py) ----------------------


class Wristband(SQLModel, table=True):
    """Which wristband is linked to which account, and how syncing with Beach Please is going."""

    id: int | None = Field(default=None, primary_key=True)
    code: str = Field(unique=True, index=True)  # BP-XXXX-XXXX, the provider's wristband id
    user_id: int = Field(foreign_key="user.id", unique=True)  # one band per account, one account per band
    linked_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    last_synced_at: datetime | None = None  # real time of the last successful fetch
    sync_failures: int = 0
    retry_at: datetime | None = None  # backoff: don't call the provider again before this


class SyncedTransaction(SQLModel, table=True):
    """Our copy of a provider transaction. The provider's id is the key, so repeats are dropped."""

    id: str = Field(primary_key=True)
    wristband_code: str = Field(index=True)
    timestamp: datetime = Field(index=True)
    type: str
    vendor: str
    zone: str
    items: list[dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON))
    total: int
    currency: str = "RON"
    refund_of: str | None = Field(default=None, index=True)
    synced_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class WristbandLink(SQLModel):
    code: str = Field(min_length=4, max_length=40)


class ProductOut(SQLModel):
    id: str
    name_en: str
    name_ro: str
    price: int  # bani
    category: str
    volume_ml: int
    alcohol_units: float


class TxItemOut(SQLModel):
    product_id: str
    name: str
    category: str
    quantity: int
    unit_price: int
    volume_ml: int


class TransactionOut(SQLModel):
    id: str
    timestamp: datetime
    type: str
    vendor: str
    zone: str
    items: list[TxItemOut]
    total: int
    currency: str
    refund_of: str | None
    refunded: bool


class WristbandOut(SQLModel):
    code: str
    linked_at: datetime
    simulated: bool  # True: SIMULATED DATA from the fake Beach Please API
    stale: bool  # the provider couldn't be reached; this is the last known state
    last_synced_at: datetime | None
    recent: list[TransactionOut]


class ConsumptionTotals(SQLModel):
    """What was bought this festival day (08:00 to 08:00), refunds taken out, repeats counted once.

    Plain data from the wristbands. What it means for the avatar is decided elsewhere.
    """

    scope: str  # "me" | "crew"
    people: int  # how many wristbands these totals come from
    day_started_at: datetime
    as_of: datetime  # festival time
    simulated: bool  # True: SIMULATED DATA from the fake Beach Please API
    stale: bool  # a provider couldn't be reached; this is the last known state
    last_synced_at: datetime | None
    water_ml: int
    soft_drinks_ml: int
    energy_drinks: int  # energy drinks and coffee
    alcoholic_drinks: int
    alcohol_units: float  # 1 unit = 10 g of pure alcohol
    food_items: int
    merch_items: int
    purchases: int
    refunds: int
    last_water_at: datetime | None
    last_food_at: datetime | None
    last_alcohol_at: datetime | None
    last_energy_drink_at: datetime | None


# --- daily goals & sponsor rewards ----------------------------------------------


class HealthSample(SQLModel, table=True):
    """Shelly's health as one crew member's phone saw it, at most every few minutes.

    A festival day's result is the crew's average of these, so a short dip
    doesn't ruin the day but a bad day overall does."""

    __table_args__ = (UniqueConstraint("user_id", "day", "slot"),)

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    day: int  # festival day, 1..5
    # Which few-minute window of the day it belongs to: one sample per window
    # per person, so leaving the app open doesn't count more than opening it.
    slot: int
    percent: int
    recorded_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class HealthReport(SQLModel):
    percent: int = Field(ge=0, le=100)


class RewardCode(SQLModel, table=True):
    """A sponsor code a crew member won on a festival day. One per person per day."""

    __table_args__ = (UniqueConstraint("user_id", "day"),)

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    day: int
    code: str = Field(unique=True, max_length=32)
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class StoryShare(SQLModel, table=True):
    """Someone shared Shelly's status to their story on a festival day."""

    __table_args__ = (UniqueConstraint("user_id", "day"),)

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    day: int
    shared_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class RewardDayOut(SQLModel):
    day: int
    date: str  # ISO date the festival day starts on
    goal: int  # percent the crew's average must reach
    reward: str  # key the app translates, e.g. "water_free"
    sponsor: str  # logo under /sponsors, or "beach-please"
    # upcoming | today | won | missed
    status: str
    average: float | None
    samples: int


class RewardCodeOut(SQLModel):
    day: int
    reward: str
    sponsor: str
    code: str


class StoryMemberOut(SQLModel):
    user_id: int
    display_name: str
    days: list[bool]


class RewardsOut(SQLModel):
    festival_start: str
    festival_days: int
    # 0 before the festival, 1..5 during it, 6 once it's over.
    current_day: int
    days: list[RewardDayOut]
    codes: list[RewardCodeOut]
    story: list[StoryMemberOut]
    shared_today: bool
    # Everyone in the crew shared their story every day: the crew is in the
    # giveaway for next year's tickets.
    giveaway_entered: bool
    demo: bool

# --- god mode (demo / judging control panel) -------------------------------------

PURCHASE_KINDS = ("water", "food", "energy", "alcohol")


class UserOverride(SQLModel, table=True):
    """Values the god panel pins on one user. A null column means "not pinned".

    Pins stay until the operator clears them: the phone applies them on every
    sync and the server ignores the phone's own stats/location for pinned fields.
    `version` goes up on every change so a phone can tell something moved.
    """

    user_id: int = Field(primary_key=True, foreign_key="user.id")
    uv_index: float | None = None
    uv_exposure_minutes: int | None = None
    in_shade: bool | None = None
    water_purchases: int | None = None
    minutes_since_last_water: int | None = None
    food_recent: int | None = None
    crew_split_minutes: int | None = None
    steps: int | None = None
    sleep_hours: float | None = None
    water_ml: int | None = None
    energy_drinks: int | None = None
    alcoholic_drinks: int | None = None
    alcohol_units: float | None = None
    food_items: int | None = None
    lat: float | None = None
    lon: float | None = None
    version: int = 0
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class Purchase(SQLModel, table=True):
    """A simulated (or, later, real wristband) purchase. Phones pick up the
    undelivered ones and play the same avatar reaction as a real purchase."""

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    kind: str
    amount_ml: int | None = None
    source: str = "god"
    delivered: bool = False
    # Festival clock (ms) when it was bought. Energy and alcohol effects are worked out
    # from it, so taking the purchase back takes the effect back.
    festival_at_ms: int | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class GlobalClock(SQLModel, table=True):
    """One row (id=1): how far the festival clock is ahead of the real one."""

    id: int = Field(default=1, primary_key=True)
    offset_ms: int = 0
    version: int = 0
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class OverrideUpdate(SQLModel):
    """Partial update: only fields present in the body change, and an explicit
    null un-pins that field."""

    uv_index: float | None = Field(default=None, ge=0, le=15)
    uv_exposure_minutes: int | None = Field(default=None, ge=0, le=100_000)
    in_shade: bool | None = None
    water_purchases: int | None = Field(default=None, ge=0, le=1_000)
    minutes_since_last_water: int | None = Field(default=None, ge=0, le=100_000)
    food_recent: int | None = Field(default=None, ge=0, le=1_000)
    crew_split_minutes: int | None = Field(default=None, ge=0, le=100_000)
    steps: int | None = Field(default=None, ge=0, le=1_000_000)
    sleep_hours: float | None = Field(default=None, ge=0, le=24)
    water_ml: int | None = Field(default=None, ge=0, le=1_000_000)
    energy_drinks: int | None = Field(default=None, ge=0, le=1_000)
    alcoholic_drinks: int | None = Field(default=None, ge=0, le=1_000)
    alcohol_units: float | None = Field(default=None, ge=0, le=1_000)
    food_items: int | None = Field(default=None, ge=0, le=1_000)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lon: float | None = Field(default=None, ge=-180, le=180)


class PurchaseCreate(SQLModel):
    kind: str
    amount_ml: int | None = Field(default=None, ge=0, le=10_000)
    # Bought this long ago on the festival clock, so a crash or a hangover can be shown on demand.
    minutes_ago: int = Field(default=0, ge=0, le=600)

    @field_validator("kind")
    @classmethod
    def check_kind(cls, v: str) -> str:
        if v not in PURCHASE_KINDS:
            raise ValueError(f"kind must be one of {', '.join(PURCHASE_KINDS)}")
        return v


class PurchaseOut(SQLModel):
    id: int
    user_id: int
    username: str
    kind: str
    amount_ml: int | None
    source: str
    delivered: bool
    created_at: datetime


class ClockUpdate(SQLModel):
    """Either an explicit offset, or "make it this moment now" (`set_to`)."""

    offset_ms: int | None = Field(default=None, ge=-30 * 86_400_000, le=30 * 86_400_000)
    set_to: datetime | None = None


class ClockOut(SQLModel):
    offset_ms: int
    version: int


class MovePoint(SQLModel):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class BulkRequest(SQLModel):
    """One request, many users. Every present part is applied to each user, in this
    order: clear pins, delete purchases, set pins, move, buy. So one request can reset a
    person and set them up again."""

    user_ids: list[int] = Field(min_length=1, max_length=500)
    override: OverrideUpdate | None = None
    clear_override: bool = False
    purchase: PurchaseCreate | None = None
    purchases: list[PurchaseCreate] = Field(default_factory=list, max_length=20)
    move: MovePoint | None = None
    delete_purchases: bool = False


class GodUserOut(SQLModel):
    user_id: int
    username: str
    display_name: str
    is_demo: bool
    shared: bool
    steps: int
    sleep_hours: float
    water_ml: int
    energy_drinks: int = 0
    alcoholic_drinks: int = 0
    alcohol_units: float = 0.0
    food_items: int = 0
    pins: dict[str, float | int | bool]
    lat: float | None
    lon: float | None
    location_at: datetime | None


class SyncPurchase(SQLModel):
    id: int
    kind: str


class SyncOut(SQLModel):
    clock_offset_ms: int
    pins: dict[str, float | int | bool]
    purchases: list[SyncPurchase]
    # Drinks still on record (festival ms). Delete the purchase and it disappears here.
    energy_at_ms: int | None = None
    alcohol_at_ms: list[int] = []


class AckRequest(SQLModel):
    ids: list[int] = Field(max_length=200)
