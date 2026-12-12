import { describe, expect, test } from "bun:test";
import {
  distanceMeters,
  FESTIVAL_BOUNDS,
  FESTIVAL_POIS,
  findNearestPoi,
  gpsToMapPoint,
  MAIN_STAGE_PREVIEW,
  MAP_HEIGHT,
  MAP_WIDTH,
  walkingMinutes,
} from "../src/map/festivalData";

describe("festival map data and geometry", () => {
  test("includes water stations, medical tents, and stages", () => {
    const water = FESTIVAL_POIS.filter((p) => p.category === "water");
    const medical = FESTIVAL_POIS.filter((p) => p.category === "medical");
    const stages = FESTIVAL_POIS.filter((p) => p.category === "stage");
    expect(water.length).toBeGreaterThanOrEqual(3);
    expect(medical.length).toBeGreaterThanOrEqual(2);
    expect(stages.length).toBeGreaterThanOrEqual(2);
  });

  test("gpsToMapPoint maps inside-bounds and clamps outside-bounds coordinates", () => {
    const inside = gpsToMapPoint(MAIN_STAGE_PREVIEW.lat, MAIN_STAGE_PREVIEW.lon);
    expect(inside.insideBounds).toBe(true);
    expect(inside.x).toBeGreaterThan(0);
    expect(inside.x).toBeLessThan(MAP_WIDTH);
    expect(inside.y).toBeGreaterThan(0);
    expect(inside.y).toBeLessThan(MAP_HEIGHT);

    const outside = gpsToMapPoint(44.4268, 26.1025); // Bucharest
    expect(outside.insideBounds).toBe(false);
    expect(outside.x).toBeGreaterThanOrEqual(0);
    expect(outside.x).toBeLessThanOrEqual(MAP_WIDTH);

    const center = gpsToMapPoint(
      (FESTIVAL_BOUNDS.minLat + FESTIVAL_BOUNDS.maxLat) / 2,
      (FESTIVAL_BOUNDS.minLon + FESTIVAL_BOUNDS.maxLon) / 2,
    );
    expect(center.insideBounds).toBe(true);
    expect(center.x).toBeCloseTo(MAP_WIDTH / 2, -1);
    expect(center.y).toBeCloseTo(MAP_HEIGHT / 2, -1);
  });

  test("findNearestPoi locates closest water and medical station", () => {
    const water = findNearestPoi(MAIN_STAGE_PREVIEW.lat, MAIN_STAGE_PREVIEW.lon, "water");
    expect(water).not.toBeNull();
    expect(water?.poi.id).toBe("water-main");
    expect(water?.meters).toBeLessThan(150);

    const medical = findNearestPoi(43.9525, 28.6365, "medical");
    expect(medical).not.toBeNull();
    expect(medical?.poi.id).toBe("medical-beach");
  });

  test("distanceMeters and walkingMinutes return sensible values", () => {
    expect(distanceMeters(43.9548, 28.6347, 43.9548, 28.6347)).toBe(0);
    expect(walkingMinutes(0)).toBe(1);
    expect(walkingMinutes(300)).toBe(4);
  });
});
