import { SERVICE_POIS, type ServiceCategory, type ServicePoi } from "./data/festivalServices";
import { EDITION_PLACES, type EditionCategory, type EditionPlace } from "./editionPlaces";
import { MAP_BBOX, MAP_SIZE, projectCoords } from "./venueBase";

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
