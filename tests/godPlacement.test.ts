import { describe, expect, test } from "bun:test";
import { clampToVenue, PLACES, spreadAround } from "../src/god/placement";
import { gpsToMapPoint } from "../src/map/festivalData";

describe("god placement", () => {
  test("a point outside the grounds is pulled back inside", () => {
    const p = clampToVenue({ lat: 50, lon: 10 });
    expect(gpsToMapPoint(p.lat, p.lon).insideBounds).toBe(true);
    const q = clampToVenue({ lat: 43.965, lon: 28.64 });
    expect(q).toEqual({ lat: 43.965, lon: 28.64 });
  });

  test("a group is spread around the spot, all inside, all different", () => {
    const spot = { lat: 43.9634, lon: 28.6414 };
    const group = spreadAround(spot, 5);
    expect(group).toHaveLength(5);
    expect(new Set(group.map((g) => `${g.lat}|${g.lon}`)).size).toBe(5);
    for (const g of group) expect(gpsToMapPoint(g.lat, g.lon).insideBounds).toBe(true);
    expect(spreadAround(spot, 1)).toEqual([spot]);
  });

  test("every named place is inside the grounds", () => {
    expect(PLACES.length).toBeGreaterThan(3);
    for (const p of PLACES) expect(gpsToMapPoint(p.lat, p.lon).insideBounds).toBe(true);
  });
});
