import { describe, expect, test } from "bun:test";
import {
  distanceMeters,
  EDITION_PLACES,
  FESTIVAL_BOUNDS,
  findNearestPoi,
  gpsToMapPoint,
  MAIN_STAGE_PREVIEW,
  MAP_SIZE,
  SERVICE_POIS,
  walkingMinutes,
} from "../src/map/festivalData";
import { OSM_AREA_LABELS, OSM_BASE_PATHS } from "../src/map/venueBase";

describe("venue geography and edition separation", () => {
  test("OSM base geography loads separately from edition places", () => {
    expect(OSM_BASE_PATHS.length).toBeGreaterThan(20);
    expect(OSM_AREA_LABELS.length).toBe(2);
    expect(OSM_BASE_PATHS.some((p) => p.category === "road")).toBe(true);
    expect(OSM_BASE_PATHS.some((p) => p.category === "candidate_venue")).toBe(true);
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

describe("festival map projection and distance helpers", () => {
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

  test("distanceMeters and walkingMinutes return sensible values", () => {
    expect(distanceMeters(43.9636697, 28.6408605, 43.9636697, 28.6408605)).toBe(0);
    expect(walkingMinutes(0)).toBe(1);
    expect(walkingMinutes(300)).toBe(4);
  });
});
