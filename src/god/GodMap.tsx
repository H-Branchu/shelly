import { useRef, useState, type PointerEvent } from "react";
import type { GodUser } from "../api";
import { mapPointToGps, MAP_SIZE } from "../map/festivalData";
import { OSM_AREA_LABELS, OSM_BASE_PATHS, projectCoords } from "../map/venueBase";
import "../map/map.css";

type Props = {
  users: GodUser[];
  selected: Set<number>;
  onToggle: (id: number) => void;
  /** Where to put these users; called on drop and on a click on empty map. */
  onMove: (userIds: number[], lat: number, lon: number) => void;
};

/** The festival map with every user as a draggable dot. */
export function GodMap({ users, selected, onToggle, onMove }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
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

  function clickMap(e: PointerEvent) {
    if (drag || selected.size === 0) return;
    const p = toSvg(e);
    if (!p) return;
    const { lat, lon } = mapPointToGps(p.x, p.y);
    onMove([...selected], lat, lon);
  }

  return (
    <svg
      ref={svgRef}
      className="fmap-svg god-map"
      viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
      onPointerMove={onMoveEvent}
      onPointerUp={drop}
      onPointerCancel={() => setDrag(null)}
      onClick={(e) => clickMap(e as unknown as PointerEvent)}
    >
      <g>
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
              transform={`translate(${x} ${y})`}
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
  );
}
