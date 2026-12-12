import osmBaseRaw from "./data/osm-base.geojson" with { type: "json" };

/**
 * Permanent venue geography extracted from OpenStreetMap (ODbL 1.0).
 * Kept strictly separate from festival-specific edition places and Shelly's
 * provisional water/medical service pins so venue updates and edition updates
 * never overwrite each other.
 */

export const MAP_SIZE = 1000;

export const MAP_BBOX = {
  west: 28.6367,
  east: 28.6515,
  south: 43.9600,
  north: 43.9700,
} as const;

const COS_LAT = Math.cos((43.965 * Math.PI) / 180);
const DX = (MAP_BBOX.east - MAP_BBOX.west) * COS_LAT;
const DY = MAP_BBOX.north - MAP_BBOX.south;
const SCALE = 900 / Math.max(DX, DY);
const X0 = MAP_SIZE / 2 - (DX * SCALE) / 2;
const Y0 = MAP_SIZE / 2 - (DY * SCALE) / 2;

/** Meters represented by 1 SVG unit in this north-up projection (~1.24 m). */
export const METERS_PER_SVG_UNIT = 111_320 / SCALE;

export function projectCoords([lon, lat]: readonly [number, number]): [number, number] {
  return [
    X0 + (lon - MAP_BBOX.west) * COS_LAT * SCALE,
    Y0 + (MAP_BBOX.north - lat) * SCALE,
  ];
}

export function unprojectCoords([x, y]: readonly [number, number]): {
  lon: number;
  lat: number;
} {
  return {
    lon: MAP_BBOX.west + (x - X0) / (COS_LAT * SCALE),
    lat: MAP_BBOX.north - (y - Y0) / SCALE,
  };
}

export type ScaleBarMetrics = {
  meters: number;
  svgUnits: number;
  widthPct: number;
};

const NICE_SCALE_METERS = [25, 50, 100, 200, 500];

/** Pick a clean metric scale bar occupying ~15–25% of the current viewBox width. */
export function computeScaleBar(viewWidth: number): ScaleBarMetrics {
  const targetMeters = viewWidth * METERS_PER_SVG_UNIT * 0.2;
  let meters = NICE_SCALE_METERS[0];
  for (const candidate of NICE_SCALE_METERS) {
    if (candidate <= targetMeters * 1.25) meters = candidate;
  }
  const svgUnits = meters / METERS_PER_SVG_UNIT;
  const widthPct = Math.round((svgUnits / viewWidth) * 1000) / 10;
  return { meters, svgUnits, widthPct };
}

/** Inverse of projectCoords: an SVG point back to [lon, lat]. */
export function unprojectPoint(x: number, y: number): [number, number] {
  return [
    MAP_BBOX.west + (x - X0) / (COS_LAT * SCALE),
    MAP_BBOX.north - (y - Y0) / SCALE,
  ];
}

export type OsmBasePath = {
  key: string;
  category: string;
  d: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
};

const RANK: Record<string, number> = {
  green: 0,
  beach: 1,
  camping_reference: 2,
  candidate_venue: 3,
  building: 4,
  coastline: 5,
  railway: 6,
  road: 7,
};

// Dark festival palette (matches the app theme): near-black land, muted green
// parks, a neon outline for the venue itself and quiet grey roads so the
// coloured pins and the neon venue stay the loudest things on the map.
const STYLE_CFG: Record<string, [fill: string, stroke: string, width: number]> = {
  green: ["#0e2418", "#133121", 0.8],
  beach: ["#2b2717", "#3a3420", 0.8],
  camping_reference: ["#12241b", "#1c3a2a", 1],
  candidate_venue: ["#0f3a1d", "#2bd62b", 1.4],
  building: ["#1d2723", "#2a3832", 0.6],
  coastline: ["none", "#2a9db5", 2],
  railway: ["none", "#5a5a6e", 2],
  road: ["none", "#3d3d52", 3],
};

const FOOTPATH_HIGHWAYS = new Set(["pedestrian", "footway", "path", "steps"]);

function buildPath(pts: ReadonlyArray<readonly [number, number]>, closed: boolean): string {
  return (
    pts
      .map((p, i) => {
        const [x, y] = projectCoords(p);
        return `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ") + (closed ? " Z" : "")
  );
}

export const OSM_BASE_PATHS: OsmBasePath[] = [...osmBaseRaw.features]
  .sort(
    (a, b) =>
      (RANK[String(a.properties.category ?? "")] ?? 0) -
      (RANK[String(b.properties.category ?? "")] ?? 0),
  )
  .flatMap((f, idx) => {
    const category = String(f.properties.category ?? "");
    const cfg = STYLE_CFG[category];
    if (!cfg) return [];

    let d = "";
    if (f.geometry.type === "Polygon") {
      const rings = f.geometry.coordinates as ReadonlyArray<ReadonlyArray<readonly [number, number]>>;
      d = rings.map((ring) => buildPath(ring, true)).join(" ");
    } else if (f.geometry.type === "LineString") {
      const line = f.geometry.coordinates as ReadonlyArray<readonly [number, number]>;
      d = buildPath(line, false);
    } else {
      return [];
    }

    const tags = (f.properties.tags ?? {}) as Record<string, unknown>;
    let strokeWidth = cfg[2];
    if (category === "road" && FOOTPATH_HIGHWAYS.has(String(tags.highway ?? ""))) {
      strokeWidth = 1.4;
    }

    let strokeDasharray: string | undefined;
    if (category === "candidate_venue" || category === "camping_reference") {
      strokeDasharray = "5 4";
    } else if (category === "railway") {
      strokeDasharray = "5 3";
    }

    return [
      {
        key: String(f.id ?? `${category}-${idx}`),
        category,
        d,
        fill: cfg[0],
        stroke: cfg[1],
        strokeWidth,
        strokeDasharray,
      },
    ];
  });

/** Closed sea water polygon built from OSM coastline segments (east of shoreline). */
export const SEA_POLYGON_PATH: string = (() => {
  const segments = osmBaseRaw.features
    .filter(
      (f) =>
        f.properties.category === "coastline" && f.geometry.type === "LineString",
    )
    .map((f) => f.geometry.coordinates as ReadonlyArray<readonly [number, number]>)
    .sort((a, b) => a[0][1] - b[0][1]);
  if (segments.length === 0) return "";
  const combined = segments.flat();
  const seaCorners: ReadonlyArray<readonly [number, number]> = [
    [28.67, 43.994],
    [28.67, 43.93],
  ];
  return buildPath([...combined, ...seaCorners], true);
})();

export const SEA_LABEL = (() => {
  const [x, y] = projectCoords([28.6498, 43.9616]);
  return { text: "MAREA NEAGRĂ", x, y };
})();

export const OSM_AREA_LABELS = [
  { text: "NIBIRU · OSM AREA", coords: [28.643, 43.9632] as const },
  { text: "CAMPING · OSM", coords: [28.645, 43.9678] as const },
].map((item) => {
  const [x, y] = projectCoords(item.coords);
  return { text: item.text, x, y };
});

export type OsmFeatureLabel = {
  text: string;
  x: number;
  y: number;
  angle: number;
  kind: "road" | "landmark";
};

const FEATURED_OSM_NAMES = new Map<string, { label: string; kind: "road" | "landmark" }>([
  ["Strada Emil Costinescu", { label: "Str. Emil Costinescu", kind: "road" }],
  ["Strada Henri Coandă", { label: "Str. Henri Coandă", kind: "road" }],
  ["Strada Tineretului", { label: "Str. Tineretului", kind: "road" }],
  ["Digul de la Epavă", { label: "Digul de la Epavă", kind: "road" }],
  ["Epava Evangelia", { label: "⚓ Epava Evangelia", kind: "landmark" }],
]);

export const OSM_STREET_LABELS: OsmFeatureLabel[] = (() => {
  const seen = new Set<string>();
  const labels: OsmFeatureLabel[] = [];

  for (const f of osmBaseRaw.features) {
    const tags = (f.properties.tags ?? {}) as Record<string, unknown>;
    const rawName = typeof tags.name === "string" ? tags.name : "";
    const spec = FEATURED_OSM_NAMES.get(rawName);
    if (!spec || seen.has(rawName)) continue;

    if (f.geometry.type === "LineString") {
      const pts = f.geometry.coordinates as ReadonlyArray<readonly [number, number]>;
      if (pts.length < 2) continue;
      const mid = pts[Math.floor(pts.length / 2)];
      const prev = pts[Math.max(0, Math.floor(pts.length / 2) - 1)];
      const next = pts[Math.min(pts.length - 1, Math.floor(pts.length / 2) + 1)];
      const [x, y] = projectCoords(mid);
      const [x1, y1] = projectCoords(prev);
      const [x2, y2] = projectCoords(next);
      let angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      if (angle > 90 || angle < -90) angle += 180;
      seen.add(rawName);
      labels.push({ text: spec.label, x, y, angle, kind: spec.kind });
    } else if (f.geometry.type === "Polygon") {
      const ring = (f.geometry.coordinates as ReadonlyArray<ReadonlyArray<readonly [number, number]>>)[0];
      if (!ring || ring.length === 0) continue;
      let sumLon = 0;
      let sumLat = 0;
      for (const [lon, lat] of ring) {
        sumLon += lon;
        sumLat += lat;
      }
      const [x, y] = projectCoords([sumLon / ring.length, sumLat / ring.length]);
      seen.add(rawName);
      labels.push({ text: spec.label, x, y, angle: 0, kind: spec.kind });
    }
  }
  return labels;
})();
