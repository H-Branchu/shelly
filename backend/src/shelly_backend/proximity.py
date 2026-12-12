"""Crew proximity: is the crew together, and since when has it been apart?

Shelly gets sad when the crew has been apart for more than 30 minutes. The
phone can't tell that on its own (it only sees its own GPS), so the server keeps
one `apart_since` per crew and every phone reads the same timer.

Rules, each chosen so Shelly never punishes people unfairly:
- Only fresh positions count (PROXIMITY_TTL, 15 min), and only positions inside
  the festival area: a crewmate still at home before the festival, or a laptop on
  the pitch stage, is not "apart". A phone that stopped uploading stops holding
  the timer apart.
- Fewer than two people sharing means "can't tell", which counts as together.
  Not sharing your location must never make Shelly sad.
- Hysteresis: apart above APART_METERS, together again only below
  TOGETHER_METERS. GPS jitter around one line would otherwise keep resetting
  the 30-minute timer.
"""

from datetime import UTC, datetime, timedelta
from math import asin, cos, radians, sin, sqrt

from sqlmodel import Session, select

from .god import pinned_location
from .models import CrewMember, CrewProximity, UserLocation

# A shared position stops being "live" after this. Crew reads never return older
# rows, so closing the app or losing signal does not leave a ghost dot behind.
LOCATION_TTL = timedelta(hours=1)

# The apart timer is stricter than the map: a dot may stay on screen as "last
# seen" for an hour, but a fix that old no longer says where someone is *now*.
# Phones upload every few seconds while sharing, so 15 quiet minutes mean the
# phone is off or offline; treating that as "still apart" would keep counting
# time nobody can vouch for. The timer restarts when sharing resumes.
PROXIMITY_TTL = timedelta(minutes=15)

# Same line as the map's "crew spread" pill (CREW_APART_METERS in festivalData.ts).
APART_METERS = 150
TOGETHER_METERS = 100
# Shelly reacts after this long apart (avatarEngine.ts uses the same 30).
SPLIT_AFTER_MINUTES = 30

# The festival map's area (MAP_BBOX in src/map/venueBase.ts).
FESTIVAL_BBOX = {"west": 28.6367, "east": 28.6515, "south": 43.9600, "north": 43.9700}


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in meters (same formula as distanceMeters on the phone)."""
    r = 6_371_000.0
    d_lat = radians(lat2 - lat1)
    d_lon = radians(lon2 - lon1)
    a = sin(d_lat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(d_lon / 2) ** 2
    return 2 * r * asin(min(1.0, sqrt(a)))


def max_spread_m(points: list[tuple[float, float]]) -> int | None:
    """Largest distance between any two points, or None with fewer than two."""
    if len(points) < 2:
        return None
    best = 0.0
    for i, (lat1, lon1) in enumerate(points):
        for lat2, lon2 in points[i + 1 :]:
            best = max(best, haversine_m(lat1, lon1, lat2, lon2))
    return round(best)


def inside_festival(lat: float, lon: float) -> bool:
    b = FESTIVAL_BBOX
    return b["south"] <= lat <= b["north"] and b["west"] <= lon <= b["east"]


def is_fresh(
    session: Session, loc: UserLocation, now: datetime, ttl: timedelta = LOCATION_TTL
) -> bool:
    """A live position: updated within `ttl`, or held by the god panel."""
    return _utc(loc.updated_at) >= now - ttl or pinned_location(session, loc.user_id)


def crew_points(session: Session, crew_id: int, now: datetime) -> list[tuple[float, float]]:
    """Fresh positions of the crew's members that are inside the festival."""
    member_ids = session.exec(select(CrewMember.user_id).where(CrewMember.crew_id == crew_id))
    points: list[tuple[float, float]] = []
    for user_id in member_ids:
        loc = session.get(UserLocation, user_id)
        if loc is None or not is_fresh(session, loc, now, PROXIMITY_TTL):
            continue
        if inside_festival(loc.lat, loc.lon):
            points.append((loc.lat, loc.lon))
    return points


def next_apart_since(
    apart_since: datetime | None, spread: int | None, now: datetime
) -> datetime | None:
    """The timer's next value given the current spread (pure, so it is easy to test)."""
    if spread is None:
        return None  # can't tell: together
    if apart_since is None:
        return now if spread > APART_METERS else None
    return None if spread < TOGETHER_METERS else apart_since


def update_proximity(session: Session, crew_id: int, now: datetime | None = None) -> CrewProximity:
    """Recompute the crew's spread and move the timer. Commits."""
    now = now or datetime.now(UTC)
    spread = max_spread_m(crew_points(session, crew_id, now))
    row = session.get(CrewProximity, crew_id)
    if row is None:
        row = CrewProximity(crew_id=crew_id)
    current = _utc(row.apart_since) if row.apart_since else None
    row.apart_since = next_apart_since(current, spread, now)
    row.spread_m = spread
    row.updated_at = now
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


def split_minutes(apart_since: datetime | None, now: datetime) -> int:
    if apart_since is None:
        return 0
    return max(0, int((now - _utc(apart_since)).total_seconds() // 60))
