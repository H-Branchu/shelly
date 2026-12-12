import { SERVICE_POIS, type ServiceCategory, type ServicePoi } from "./data/festivalServices";
import { EDITION_PLACES, type EditionCategory, type EditionPlace } from "./editionPlaces";
import { MAP_BBOX, MAP_SIZE, projectCoords, unprojectPoint } from "./venueBase";

export { MAP_BBOX as FESTIVAL_BOUNDS, MAP_SIZE };
export { EDITION_PLACES, SERVICE_POIS };
export type { EditionCategory, EditionPlace, ServiceCategory, ServicePoi };

/** Preview coordinates anchored at Main Stage from edition-features.geojson. */
export const MAIN_STAGE_PREVIEW = {
  lat: 43.9636697,
  lon: 28.6408605,
} as const;

export type MapPoint = {
  x: number;
  y: number;
  insideBounds: boolean;
};

/** Project GPS (lat, lon) onto the 1000x1000 north-up OSM SVG coordinate space. */
export function gpsToMapPoint(lat: number, lon: number): MapPoint {
  const { west, east, south, north } = MAP_BBOX;
  const insideBounds = lat >= south && lat <= north && lon >= west && lon <= east;
  const [rawX, rawY] = projectCoords([lon, lat]);
  return {
    x: Math.max(20, Math.min(MAP_SIZE - 20, Math.round(rawX * 100) / 100)),
    y: Math.max(20, Math.min(MAP_SIZE - 20, Math.round(rawY * 100) / 100)),
    insideBounds,
  };
}

/** Inverse of gpsToMapPoint (before its edge clamping): an SVG point to GPS. */
export function mapPointToGps(x: number, y: number): { lat: number; lon: number } {
  const [lon, lat] = unprojectPoint(x, y);
  return { lat, lon };
}

/** Haversine distance in meters between two GPS coordinates. */
export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export type CardinalDir = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

const COMPASS_SECTORS: ReadonlyArray<{ cardinal: CardinalDir; arrow: string }> = [
  { cardinal: "N", arrow: "↑" },
  { cardinal: "NE", arrow: "↗" },
  { cardinal: "E", arrow: "→" },
  { cardinal: "SE", arrow: "↘" },
  { cardinal: "S", arrow: "↓" },
  { cardinal: "SW", arrow: "↙" },
  { cardinal: "W", arrow: "←" },
  { cardinal: "NW", arrow: "↖" },
];

/** Compute compass bearing (0..359 deg) and 8-way cardinal arrow from point 1 to point 2. */
export function compassBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): { degrees: number; cardinal: CardinalDir; arrow: string } {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLon = toRad(lon2 - lon1);
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  const degrees = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
  const idx = Math.round(degrees / 45) % 8;
  return { degrees, ...COMPASS_SECTORS[idx] };
}

/** Accent-insensitive lowercase normalization (e.g. "Jägermeister" -> "jagermeister"). */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Match search queries against place names (accent-insensitive) or `#legend` numbers. */
export function matchesPlaceQuery(
  query: string,
  fields: ReadonlyArray<string>,
  legendNumber?: number,
): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  if (legendNumber !== undefined) {
    const cleanNum = q.startsWith("#") ? q.slice(1).trim() : q;
    if (/^\d+$/.test(cleanNum) && String(legendNumber) === cleanNum) {
      return true;
    }
  }
  return fields.some((field) => normalizeSearch(field).includes(q));
}

/** Find the closest provisional service POI ("water" or "medical"). */
export function findNearestPoi(
  lat: number,
  lon: number,
  category: ServiceCategory,
): { poi: ServicePoi; meters: number } | null {
  let best: { poi: ServicePoi; meters: number } | null = null;
  for (const poi of SERVICE_POIS) {
    if (poi.category !== category) continue;
    const meters = distanceMeters(lat, lon, poi.lat, poi.lon);
    if (!best || meters < best.meters) {
      best = { poi, meters };
    }
  }
  return best;
}

/** Approximate festival crowd walk time (~75 m/min). */
export function walkingMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / 75));
}

/**
 * Beyond this spread the crew counts as apart. The backend's proximity timer
 * (backend/src/shelly_backend/proximity.py, APART_METERS) uses the same line.
 */
export const CREW_APART_METERS = 150;

/** Maximum pairwise distance (m) across a group of coordinates, or null if < 2 points. */
export function maxCrewSpreadMeters(
  points: ReadonlyArray<{ lat: number; lon: number }>,
): number | null {
  if (points.length < 2) return null;
  let maxDist = 0;
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const d = distanceMeters(points[i].lat, points[i].lon, points[j].lat, points[j].lon);
      if (d > maxDist) maxDist = d;
    }
  }
  return maxDist;
}

/** Compute a square SVG viewBox framing all provided coordinates with generous padding. */
export function fitPointsViewBox(
  points: ReadonlyArray<{ lon: number; lat: number }>,
  minSize = 260,
): { x: number; y: number; w: number; h: number } {
  if (points.length === 0) {
    return { x: 0, y: 0, w: MAP_SIZE, h: MAP_SIZE };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of points) {
    const [x, y] = projectCoords([pt.lon, pt.lat]);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = Math.max(maxX - minX, maxY - minY);
  const w = Math.max(minSize, Math.min(MAP_SIZE, span * 1.48 + 90));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const margin = w * 0.08;
  const minPos = -margin;
  const maxPos = MAP_SIZE - w + margin;
  const x = Math.max(minPos, Math.min(maxPos, cx - w / 2));
  const y = Math.max(minPos, Math.min(maxPos, cy - w / 2));
  return { x, y, w, h: w };
}
