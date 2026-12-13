import { memo, type CSSProperties, type ReactNode } from "react";
import { EDITION_PLACES, SERVICE_POIS } from "../../src/map/festivalData";
import { EditionBuilding, ServiceBuilding, StageFootprint } from "../../src/map/MapBuildings";
import { OSM_BASE_PATHS, SEA_POLYGON_PATH, projectCoords } from "../../src/map/venueBase";
import "../../src/map/map.css";

/** The camera: top-left corner and width, in map units (the map is 1000 across). */
export type View = { x: number; y: number; w: number };

/** Where the real places are, in map units. */
export const PLACE = {
  mainStage: [303, 612],
  waterMain: [335.8, 635.2],
  medical: [420.9, 567.6],
  essence: [504, 598.8],
  tram: [641.7, 536.1],
  redBull: [401.4, 460.2],
  foodRow: [514.9, 442.7],
  ferris: [393.3, 384.5],
  waterFood: [463.5, 525.3],
  plaza: [430, 520],
} as const satisfies Record<string, readonly [number, number]>;

const noop = () => {};

/** The app's own festival map, drawn once: sea, land, roads, stages, stalls, water and medical. */
const MapLayers = memo(function MapLayers() {
  return (
    <>
      <rect x="-200" y="-200" width="1400" height="1400" fill="#070b09" />
      {SEA_POLYGON_PATH && <path d={SEA_POLYGON_PATH} fill="#bfe6f2" />}
      {OSM_BASE_PATHS.map((p) => (
        <path
          key={p.key}
          d={p.d}
          fill={p.fill}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          strokeDasharray={p.strokeDasharray}
          vectorEffect="non-scaling-stroke"
          fillRule="evenodd"
        />
      ))}
      {EDITION_PLACES.filter((p) => p.category === "stage").map((place) => {
        const [x, y] = projectCoords([place.lon, place.lat]);
        return (
          <g key={`fp-${place.id}`} transform={`translate(${x} ${y})`}>
            <StageFootprint place={place} selected={false} />
          </g>
        );
      })}
      {EDITION_PLACES.map((place) => {
        const [x, y] = projectCoords([place.lon, place.lat]);
        return (
          <g key={place.id} transform={`translate(${x} ${y})`}>
            <EditionBuilding place={place} selected={false} favorite={false} scale={0.36} onSelect={noop} />
          </g>
        );
      })}
      {SERVICE_POIS.map((poi) => {
        const [x, y] = projectCoords([poi.lon, poi.lat]);
        return (
          <g key={poi.id} transform={`translate(${x} ${y})`}>
            <ServiceBuilding poi={poi} label={poi.name.en} selected={false} favorite={false} scale={0.36} onSelect={noop} />
          </g>
        );
      })}
    </>
  );
});

type Props = {
  view: View;
  width: number;
  height: number;
  /** 0 = as in the app, 1 = fully dimmed (for text on top). */
  dim?: number;
  style?: CSSProperties;
  children?: ReactNode;
};

/** A window onto the festival. Children are drawn in map units, on top of the map. */
export function World({ view, width, height, dim = 0, style, children }: Props) {
  const h = (view.w * height) / width;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`${view.x} ${view.y} ${view.w} ${h}`}
      style={{ position: "absolute", left: 0, top: 0, display: "block", ...style }}
    >
      <MapLayers />
      {dim > 0 && <rect x={view.x} y={view.y} width={view.w} height={h} fill="#050509" opacity={dim} />}
      {children}
    </svg>
  );
}

/** A camera that looks at a point, `w` map units wide. */
export function lookAt(cx: number, cy: number, w: number, width: number, height: number): View {
  return { x: cx - w / 2, y: cy - (w * height) / width / 2, w };
}

/** Where a map point lands on screen. */
export function toScreen(view: View, width: number, p: readonly [number, number]): [number, number] {
  const k = width / view.w;
  return [(p[0] - view.x) * k, (p[1] - view.y) * k];
}
