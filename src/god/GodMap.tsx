import { useState, type PointerEvent } from "react";
import type { GodUser } from "../api";
import { useLang } from "../auth/i18n";
import { fitPointsViewBox, mapPointToGps, MAP_SIZE } from "../map/festivalData";
import { CompassFitIcon } from "../map/MapBuildings";
import { MapControls } from "../map/MapControls";
import { clampView, type ViewBox } from "../map/mapView";
import { useMapView } from "../map/useMapView";
import { OSM_AREA_LABELS, OSM_BASE_PATHS, projectCoords, SEA_POLYGON_PATH } from "../map/venueBase";
import "../map/map.css";

// Same zoom feel as the festival map, but it may zoom all the way out to the whole venue.
const LIMITS = { minW: 60, maxW: MAP_SIZE };
const FULL_VIEW: ViewBox = { x: 0, y: 0, w: MAP_SIZE, h: MAP_SIZE };

type Props = {
  users: GodUser[];
  selected: Set<number>;
  onToggle: (id: number) => void;
  /** Where to put these users; called when a dot is dropped. */
  onMove: (userIds: number[], lat: number, lon: number) => void;
};

/** The festival map with every user as a draggable dot. */
export function GodMap({ users, selected, onToggle, onMove }: Props) {
  const { t } = useLang();
  const map = useMapView({ limits: LIMITS, initial: FULL_VIEW });
  const { svgRef, view } = map;
  // Dots and labels keep their on-screen size however far you zoom in.
  const k = view.w / MAP_SIZE;
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; moved: boolean } | null>(null);

  function toSvg(e: PointerEvent): { x: number; y: number } | null {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  function onMoveEvent(e: PointerEvent) {
    if (!drag) return;
    const p = toSvg(e);
    if (p) setDrag({ ...drag, ...p, moved: true });
  }

  function drop() {
    if (!drag) return;
    if (drag.moved) {
      const { lat, lon } = mapPointToGps(drag.x, drag.y);
      // Dragging a selected dot moves the whole selection; otherwise just that one.
      const ids = selected.has(drag.id) ? [...selected] : [drag.id];
      onMove(ids, lat, lon);
    } else {
      onToggle(drag.id);
    }
    setDrag(null);
  }

  function fitUsers() {
    const pts = users
      .filter((u) => u.lat !== null && u.lon !== null)
      .map((u) => ({ lat: u.lat as number, lon: u.lon as number }));
    if (pts.length === 0) return;
    map.setView(clampView(fitPointsViewBox(pts, 200), LIMITS));
  }

  return (
    <div className="fmap-canvas-wrap god-map-wrap" tabIndex={0} onKeyDown={(e) => map.onKeyDown(e)}>
      <svg
        ref={svgRef}
        className="fmap-svg god-map"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        onPointerDown={map.onPointerDown}
        onPointerMove={(e) => {
          map.onPointerMove(e);
          onMoveEvent(e);
        }}
        onPointerUp={(e) => {
          map.onPointerUp(e);
          drop();
        }}
        onPointerCancel={(e) => {
          map.onPointerUp(e);
          setDrag(null);
        }}
        onDoubleClick={map.onDoubleClick}
      >
        <g>
          {SEA_POLYGON_PATH && <path d={SEA_POLYGON_PATH} fill="#bfe6f2" stroke="none" />}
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
          {OSM_AREA_LABELS.map((l) => (
            <text key={l.text} x={l.x} y={l.y} textAnchor="middle" fill="#688a70" fontSize="10" fontWeight="800" pointerEvents="none">
              {l.text}
            </text>
          ))}
        </g>
        {users
          .filter((u) => u.lat !== null && u.lon !== null)
          .map((u) => {
            const [bx, by] = projectCoords([u.lon as number, u.lat as number]);
            const dragging = drag?.id === u.user_id && drag.moved;
            const x = dragging ? drag.x : bx;
            const y = dragging ? drag.y : by;
            const on = selected.has(u.user_id);
            return (
              <g
                key={u.user_id}
                data-marker="user"
                transform={`translate(${x} ${y}) scale(${k})`}
                style={{ cursor: "grab", touchAction: "none" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ id: u.user_id, x: bx, y: by, moved: false });
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <circle r={on ? 13 : 10} fill={on ? "#00ff00" : "#e100ff"} stroke="#fff" strokeWidth={2.5} />
                <text y={-17} textAnchor="middle" fontSize="11" fontWeight="800" fill="#17382e" stroke="#fff" strokeWidth={3} paintOrder="stroke" pointerEvents="none">
                  {u.display_name}
                </text>
              </g>
            );
          })}
      </svg>
      <MapControls
        canZoomIn={map.canZoomIn}
        canZoomOut={map.canZoomOut}
        onZoomIn={() => map.zoomBy(0.75)}
        onZoomOut={() => map.zoomBy(1.33)}
        onReset={map.reset}
      >
        <button type="button" aria-label={t("godFitUsers")} title={t("godFitUsers")} onClick={fitUsers}>
          <CompassFitIcon size={17} />
        </button>
      </MapControls>
    </div>
  );
}
