import { describe, expect, test } from "bun:test";
import {
  compassBearing,
  distanceMeters,
  EDITION_PLACES,
  FESTIVAL_BOUNDS,
  findNearestPoi,
  fitPointsViewBox,
  gpsToMapPoint,
  MAIN_STAGE_PREVIEW,
  MAP_SIZE,
  matchesPlaceQuery,
  maxCrewSpreadMeters,
  normalizeSearch,
  SERVICE_POIS,
  walkingMinutes,
} from "../src/map/festivalData";
import {
  computeScaleBar,
  OSM_AREA_LABELS,
  OSM_BASE_PATHS,
  OSM_STREET_LABELS,
  projectCoords,
  SEA_POLYGON_PATH,
  unprojectCoords,
} from "../src/map/venueBase";

describe("venue geography and edition separation", () => {
  test("OSM base geography loads separately from edition places", () => {
    expect(OSM_BASE_PATHS.length).toBeGreaterThan(20);
    expect(OSM_AREA_LABELS.length).toBe(2);
    expect(OSM_BASE_PATHS.some((p) => p.category === "road")).toBe(true);
    expect(OSM_BASE_PATHS.some((p) => p.category === "candidate_venue")).toBe(true);
    expect(SEA_POLYGON_PATH.startsWith("M")).toBe(true);
    expect(SEA_POLYGON_PATH.endsWith("Z")).toBe(true);
    expect(OSM_STREET_LABELS.length).toBeGreaterThanOrEqual(3);
  });

  test("edition-features.geojson loads all 72 festival places", () => {
    expect(EDITION_PLACES.length).toBe(72);
    expect(EDITION_PLACES.filter((p) => p.category === "stage").length).toBe(10);
    expect(EDITION_PLACES.filter((p) => p.category === "restaurant").length).toBe(22);
    expect(EDITION_PLACES.filter((p) => p.category === "experience").length).toBe(36);
    expect(EDITION_PLACES.filter((p) => p.category === "fun").length).toBe(4);
  });

  test("service POIs include water stations and medical tents inside venue bbox", () => {
    const water = SERVICE_POIS.filter((p) => p.category === "water");
    const medical = SERVICE_POIS.filter((p) => p.category === "medical");
    expect(water.length).toBeGreaterThanOrEqual(3);
    expect(medical.length).toBeGreaterThanOrEqual(2);
    for (const poi of SERVICE_POIS) {
      expect(gpsToMapPoint(poi.lat, poi.lon).insideBounds).toBe(true);
    }
  });
});

describe("festival map projection, search, and crew helpers", () => {
  test("projectCoords and unprojectCoords round-trip accurately", () => {
    const [x, y] = projectCoords([MAIN_STAGE_PREVIEW.lon, MAIN_STAGE_PREVIEW.lat]);
    const back = unprojectCoords([x, y]);
    expect(back.lon).toBeCloseTo(MAIN_STAGE_PREVIEW.lon, 6);
    expect(back.lat).toBeCloseTo(MAIN_STAGE_PREVIEW.lat, 6);
  });

  test("gpsToMapPoint maps inside-bounds and flags outside-bounds coordinates", () => {
    const inside = gpsToMapPoint(MAIN_STAGE_PREVIEW.lat, MAIN_STAGE_PREVIEW.lon);
    expect(inside.insideBounds).toBe(true);
    expect(inside.x).toBeGreaterThan(0);
    expect(inside.x).toBeLessThan(MAP_SIZE);
    expect(inside.y).toBeGreaterThan(0);
    expect(inside.y).toBeLessThan(MAP_SIZE);

    const outside = gpsToMapPoint(44.4268, 26.1025); // Bucharest
    expect(outside.insideBounds).toBe(false);
    expect(outside.x).toBeGreaterThanOrEqual(20);
    expect(outside.x).toBeLessThanOrEqual(MAP_SIZE - 20);

    const center = gpsToMapPoint(
      (FESTIVAL_BOUNDS.south + FESTIVAL_BOUNDS.north) / 2,
      (FESTIVAL_BOUNDS.west + FESTIVAL_BOUNDS.east) / 2,
    );
    expect(center.insideBounds).toBe(true);
    expect(center.x).toBeCloseTo(MAP_SIZE / 2, -1);
    expect(center.y).toBeCloseTo(MAP_SIZE / 2, -1);
  });

  test("findNearestPoi locates closest water and medical station", () => {
    const water = findNearestPoi(MAIN_STAGE_PREVIEW.lat, MAIN_STAGE_PREVIEW.lon, "water");
    expect(water).not.toBeNull();
    expect(water?.poi.id).toBe("water-main");
    expect(water?.meters).toBeLessThan(150);

    const medical = findNearestPoi(43.9636, 28.6467, "medical");
    expect(medical).not.toBeNull();
    expect(medical?.poi.id).toBe("medical-beach");
  });

  test("compassBearing returns cardinal directions and arrows", () => {
    const north = compassBearing(43.96, 28.64, 43.97, 28.64);
    expect(north.cardinal).toBe("N");
    expect(north.arrow).toBe("↑");

    const east = compassBearing(43.96, 28.64, 43.96, 28.65);
    expect(east.cardinal).toBe("E");
    expect(east.arrow).toBe("→");
  });

  test("matchesPlaceQuery handles diacritics and #legend numbers", () => {
    expect(normalizeSearch("Jägermeister")).toBe("jagermeister");
    expect(matchesPlaceQuery("jager", ["Jägermeister Music Spot"], 6)).toBe(true);
    expect(matchesPlaceQuery("#6", ["Jägermeister Music Spot"], 6)).toBe(true);
    expect(matchesPlaceQuery("6", ["Jägermeister Music Spot"], 6)).toBe(true);
    expect(matchesPlaceQuery("#7", ["Jägermeister Music Spot"], 6)).toBe(false);
  });

  test("computeScaleBar returns clean metric increments across zoom levels", () => {
    const full = computeScaleBar(1000);
    expect([25, 50, 100, 200, 500]).toContain(full.meters);
    expect(full.widthPct).toBeGreaterThan(5);
    const zoomed = computeScaleBar(250);
    expect(zoomed.meters).toBeLessThan(full.meters);
  });

  test("maxCrewSpreadMeters and fitPointsViewBox handle crew framing", () => {
    expect(maxCrewSpreadMeters([{ lat: 43.9637, lon: 28.6412 }])).toBeNull();
    const spread = maxCrewSpreadMeters([
      { lat: 43.9637, lon: 28.6412 },
      { lat: 43.9646, lon: 28.6462 },
    ]);
    expect(spread).not.toBeNull();
    expect(spread!).toBeGreaterThan(300);

    const vb = fitPointsViewBox([
      { lat: 43.9637, lon: 28.6412 },
      { lat: 43.9646, lon: 28.6462 },
    ]);
    expect(vb.w).toBeGreaterThanOrEqual(260);
    expect(vb.w).toBeLessThanOrEqual(MAP_SIZE);
    expect(vb.w).toBe(vb.h);

    // Focusing near Main Stage (west side) keeps x on the west side, not clamped right.
    const westBox = fitPointsViewBox([MAIN_STAGE_PREVIEW]);
    expect(westBox.x).toBeLessThan(260);
    expect(westBox.y).toBeGreaterThan(350);
  });

  test("distanceMeters and walkingMinutes return sensible values", () => {
    expect(distanceMeters(43.9636697, 28.6408605, 43.9636697, 28.6408605)).toBe(0);
    expect(walkingMinutes(0)).toBe(1);
    expect(walkingMinutes(300)).toBe(4);
  });
});
