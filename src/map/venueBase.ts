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

export function projectCoords([lon, lat]: readonly [number, number]): [number, number] {
  return [
    X0 + (lon - MAP_BBOX.west) * COS_LAT * SCALE,
    Y0 + (MAP_BBOX.north - lat) * SCALE,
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

const STYLE_CFG: Record<string, [fill: string, stroke: string, width: number]> = {
  green: ["#dcebd7", "#d0e2cc", 0.8],
  beach: ["#ecdeb8", "#e1d2a9", 0.8],
  camping_reference: ["#e1e8ce", "#b5c8a3", 1],
  candidate_venue: ["#c6e0b8", "#76a97e", 1.5],
  building: ["#c2d2c1", "#b4c9b6", 0.6],
  coastline: ["none", "#88bfba", 2],
  railway: ["none", "#6e8578", 2],
  road: ["none", "#ffffff", 3],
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

export const OSM_AREA_LABELS = [
  { text: "NIBIRU · OSM AREA", coords: [28.643, 43.9632] as const },
  { text: "CAMPING · OSM", coords: [28.645, 43.9678] as const },
].map((item) => {
  const [x, y] = projectCoords(item.coords);
  return { text: item.text, x, y };
});
