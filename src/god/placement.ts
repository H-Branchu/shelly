import { EDITION_PLACES } from "../map/editionPlaces";
import { SERVICE_POIS } from "../map/data/festivalServices";
import { MAP_BBOX } from "../map/venueBase";

export type LatLon = { lat: number; lon: number };

// A pin on the very edge counts as "outside" for the phones, so stay a hair inside.
const INSET = 0.00008;

/** Keep a point inside the festival grounds: outside it, phones and the apart timer ignore it. */
export function clampToVenue(p: LatLon): LatLon {
  return {
    lat: Math.min(MAP_BBOX.north - INSET, Math.max(MAP_BBOX.south + INSET, p.lat)),
    lon: Math.min(MAP_BBOX.east - INSET, Math.max(MAP_BBOX.west + INSET, p.lon)),
  };
}

/** Put `count` people on a small ring around a spot so they do not stack on one pixel. */
export function spreadAround(center: LatLon, count: number, radiusM = 16): LatLon[] {
  if (count <= 1) return [clampToVenue(center)];
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.cos((center.lat * Math.PI) / 180));
  return Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count;
    return clampToVenue({
      lat: center.lat + Math.sin(angle) * dLat,
      lon: center.lon + Math.cos(angle) * dLon,
    });
  });
}

export type Place = { id: string; label: { en: string; ro: string }; lat: number; lon: number };

/** Named spots the operator can send people to: stages, water and medical points. */
export const PLACES: Place[] = [
  ...EDITION_PLACES.filter((p) => p.category === "stage").map((p) => ({
    id: `stage-${p.id}`,
    label: { en: p.name, ro: p.name },
    lat: p.lat,
    lon: p.lon,
  })),
  ...SERVICE_POIS.map((p) => ({
    id: p.id,
    label: p.name,
    lat: p.lat,
    lon: p.lon,
  })),
];
