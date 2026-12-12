import { describe, expect, test } from "bun:test";
import { clampView, zoomView } from "../src/map/mapView";

const LIMITS = { minW: 60, maxW: 1000 };

describe("map view", () => {
  test("clampView keeps the zoom and position inside the limits", () => {
    const v = clampView({ x: -5000, y: 5000, w: 10, h: 10 }, LIMITS);
    expect(v.w).toBe(60);
    expect(v.h).toBe(60);
    expect(v.x).toBeCloseTo(-60 * 0.08);
    expect(v.y).toBeCloseTo(1000 - 60 + 60 * 0.08);
  });

  test("zoomView zooms in around the anchor and stops at the limit", () => {
    const start = { x: 0, y: 0, w: 1000, h: 1000 };
    const centre = zoomView(start, 0.5, LIMITS);
    expect(centre).toEqual({ x: 250, y: 250, w: 500, h: 500 });
    const corner = zoomView(start, 0.5, LIMITS, { fx: 0, fy: 0 });
    expect(corner.x).toBeCloseTo(0);
    expect(corner.y).toBeCloseTo(0);
    expect(zoomView(start, 0.0001, LIMITS).w).toBe(60);
    expect(zoomView(start, 3, LIMITS).w).toBe(1000);
  });
});
