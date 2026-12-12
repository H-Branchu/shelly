import { useState, type DragEvent, type PointerEvent } from "react";
import type { GodUser } from "../api";
import { useLang } from "../auth/i18n";
import { fitPointsViewBox, mapPointToGps, MAP_SIZE } from "../map/festivalData";
import { CompassFitIcon } from "../map/MapBuildings";
import { MapControls } from "../map/MapControls";
import { clampView, type ViewBox } from "../map/mapView";
import { useMapView } from "../map/useMapView";
import { OSM_AREA_LABELS, OSM_BASE_PATHS, projectCoords, SEA_POLYGON_PATH } from "../map/venueBase";
import { PLACES } from "./placement";
import "../map/map.css";

// Same zoom feel as the festival map, but it may zoom all the way out to the whole venue.
const LIMITS = { minW: 60, maxW: MAP_SIZE };
// Open on the festival grounds, not the whole surrounding town.
const START_W = Math.round(MAP_SIZE * 0.6);
const START_VIEW: ViewBox = {
  x: Math.round((MAP_SIZE - START_W) / 2),
  y: Math.round((MAP_SIZE - START_W) / 2),
  w: START_W,
  h: START_W,
};
const FULL_VIEW: ViewBox = { x: 0, y: 0, w: MAP_SIZE, h: MAP_SIZE };
const DRAG_MIME = "application/x-god-user";
const DRAG_PX = 4;

export const dragUserPayload = (id: number) => ({ mime: DRAG_MIME, value: String(id) });

type Props = {
  users: GodUser[];
  selected: Set<number>;
  onToggle: (id: number) => void;
  /** Where to put these users; called when a dot (or a person from the list) is dropped. */
  onMove: (userIds: number[], lat: number, lon: number) => void;
};

type Drag = { id: number; x: number; y: number; startX: number; startY: number; moved: boolean };

/** The festival map with every user as a draggable dot. */
export function GodMap({ users, selected, onToggle, onMove }: Props) {
  const { t, lang } = useLang();
  const map = useMapView({ limits: LIMITS, initial: START_VIEW });
  const { svgRef, view } = map;
  // Dots and labels keep their on-screen size however far you zoom in.
  const k = view.w / MAP_SIZE;
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState(false);

  function toSvg(clientX: number, clientY: number): { x: number; y: number } | null {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  const whoMoves = (id: number) => (selected.has(id) ? [...selected] : [id]);

  function onDotMove(e: PointerEvent) {
    if (!drag) return;
    const p = toSvg(e.clientX, e.clientY);
    if (!p) return;
    const far = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > DRAG_PX;
    setDrag({ ...drag, ...(drag.moved || far ? p : {}), moved: drag.moved || far });
  }

  function drop() {
    if (!drag) return;
    if (drag.moved) {
      const { lat, lon } = mapPointToGps(drag.x, drag.y);
      onMove(whoMoves(drag.id), lat, lon);
    } else {
      onToggle(drag.id);
    }
    setDrag(null);
  }

  // A person dragged in from the list.
  function onListDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    const id = Number(e.dataTransfer.getData(DRAG_MIME));
    const p = toSvg(e.clientX, e.clientY);
    if (!Number.isFinite(id) || !p) return;
    const { lat, lon } = mapPointToGps(p.x, p.y);
    onMove(whoMoves(id), lat, lon);
  }

  function fitUsers() {
    const pts = users
      .filter((u) => u.lat !== null && u.lon !== null)
      .map((u) => ({ lat: u.lat as number, lon: u.lon as number }));
    if (pts.length === 0) return;
    map.setView(clampView(fitPointsViewBox(pts, 200), LIMITS));
  }

  const showLabels = view.w < 360;

  return (
    <div
      className={`fmap-canvas-wrap god-map-wrap${over ? " god-map-over" : ""}`}
      tabIndex={0}
      onKeyDown={(e) => map.onKeyDown(e)}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_MIME)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onListDrop}
    >
      <svg
        ref={svgRef}
        className="fmap-svg god-map"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        onPointerDown={map.onPointerDown}
        onPointerMove={(e) => {
          map.onPointerMove(e);
          onDotMove(e);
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

        {PLACES.map((p) => {
          const [x, y] = projectCoords([p.lon, p.lat]);
          const tone = p.id.startsWith("water") ? "#1b9fd6" : p.id.startsWith("stage") ? "#d9a400" : "#e0334f";
          return (
            <g key={p.id} transform={`translate(${x} ${y}) scale(${k})`} pointerEvents="none">
              <rect x={-4} y={-4} width={8} height={8} rx={2} fill={tone} stroke="#fff" strokeWidth={1.5} />
              {showLabels && (
                <text y={15} textAnchor="middle" fontSize="9" fontWeight="700" fill="#17382e" stroke="#fff" strokeWidth={2.5} paintOrder="stroke">
                  {p.label[lang]}
                </text>
              )}
            </g>
          );
        })}

        {users
          .filter((u) => u.lat !== null && u.lon !== null)
          .map((u) => {
            const [bx, by] = projectCoords([u.lon as number, u.lat as number]);
            const dragging = drag?.id === u.user_id && drag.moved;
            const x = dragging ? drag.x : bx;
            const y = dragging ? drag.y : by;
            const on = selected.has(u.user_id);
            const groupSize = dragging ? whoMoves(u.user_id).length : 1;
            return (
              <g
                key={u.user_id}
                data-marker="user"
                transform={`translate(${x} ${y}) scale(${k})`}
                style={{ cursor: dragging ? "grabbing" : "grab", touchAction: "none" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ id: u.user_id, x: bx, y: by, startX: e.clientX, startY: e.clientY, moved: false });
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <circle r={on ? 15 : 12} fill={on ? "#00ff00" : "#e100ff"} stroke="#fff" strokeWidth={3} opacity={dragging ? 0.85 : 1} />
                {groupSize > 1 && (
                  <text y={5} textAnchor="middle" fontSize="13" fontWeight="900" fill="#050509" pointerEvents="none">
                    {groupSize}
                  </text>
                )}
                <text y={-21} textAnchor="middle" fontSize="13" fontWeight="800" fill="#17382e" stroke="#fff" strokeWidth={3.5} paintOrder="stroke" pointerEvents="none">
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
        <button type="button" aria-label={t("godWholeMap")} title={t("godWholeMap")} onClick={() => map.setView(FULL_VIEW)}>
          ⤢
        </button>
        <button type="button" aria-label={t("godFitUsers")} title={t("godFitUsers")} onClick={fitUsers}>
          <CompassFitIcon size={17} />
        </button>
      </MapControls>
      {over && <div className="god-map-drop">{t("godDropHere")}</div>}
    </div>
  );
}
