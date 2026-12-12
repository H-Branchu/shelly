import { MAP_SIZE } from "./venueBase";

export type ViewBox = { x: number; y: number; w: number; h: number };

/** How far a map may zoom in (`minW`) and out (`maxW`), as viewBox widths. */
export type ViewLimits = { minW: number; maxW: number };

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Keep the viewBox inside the venue: never zoom past the limits or pan far off the map. */
export function clampView(v: ViewBox, limits: ViewLimits): ViewBox {
  const w = clamp(v.w, limits.minW, limits.maxW);
  const margin = w * 0.08;
  const minPos = -margin;
  const maxPos = MAP_SIZE - w + margin;
  return {
    x: clamp(v.x, minPos, maxPos),
    y: clamp(v.y, minPos, maxPos),
    w,
    h: w,
  };
}

/** Zoom by `factor` (< 1 zooms in), keeping the point at `anchor` (0..1 of the view) still. */
export function zoomView(
  v: ViewBox,
  factor: number,
  limits: ViewLimits,
  anchor?: { fx: number; fy: number },
): ViewBox {
  const nextW = clamp(v.w * factor, limits.minW, limits.maxW);
  const fx = anchor?.fx ?? 0.5;
  const fy = anchor?.fy ?? 0.5;
  return clampView(
    {
      x: v.x + (v.w - nextW) * fx,
      y: v.y + (v.h - nextW) * fy,
      w: nextW,
      h: nextW,
    },
    limits,
  );
}
