import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { CrewMemberLocation } from "../api";
import { useLang } from "../auth/i18n";
import { isStale, useCrewLocations } from "../crew/CrewLocationContext";
import { useLiveLocation } from "../useLiveLocation";
import {
  distanceMeters,
  EDITION_PLACES,
  findNearestPoi,
  gpsToMapPoint,
  MAIN_STAGE_PREVIEW,
  MAP_SIZE,
  SERVICE_POIS,
  walkingMinutes,
  type EditionCategory,
  type EditionPlace,
  type ServiceCategory,
  type ServicePoi,
} from "./festivalData";
import { OSM_AREA_LABELS, OSM_BASE_PATHS, projectCoords } from "./venueBase";
import "./map.css";

type FilterMode =
  | "all"
  | "water"
  | "medical"
  | "friends"
  | EditionCategory;

type SelectedTarget =
  | { kind: "service"; poi: ServicePoi }
  | { kind: "edition"; place: EditionPlace }
  | { kind: "friend"; friend: CrewMemberLocation };

type ViewBox = { x: number; y: number; w: number; h: number };

type FestivalMapProps = {
  /**
   * True inside the app: draws crew friends, uses the shared location context,
   * and offers the "share my location" switch. False in the logged-out offline
   * modal, which still gets local GPS for "where am I".
   */
  showFriends?: boolean;
  /** Used to leave my own dot out of the friends layer. */
  currentUsername?: string;
};

const DEFAULT_VIEW: ViewBox = { x: 0, y: 0, w: MAP_SIZE, h: MAP_SIZE };

const EDITION_COLORS: Record<EditionCategory, string> = {
  stage: "#e98dc0",
  restaurant: "#76d6c2",
  experience: "#c8a2f2",
  fun: "#f1c66f",
};

const FRIEND_COLORS = [
  "#16a34a",
  "#ea580c",
  "#0284c7",
  "#9333ea",
  "#db2777",
  "#0d9488",
  "#ca8a04",
  "#4f46e5",
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function friendColor(userId: number): string {
  return FRIEND_COLORS[Math.abs(userId) % FRIEND_COLORS.length];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Keep the viewBox on the map: never let a drag or zoom lose the venue. */
function clampView(v: ViewBox): ViewBox {
  const w = clamp(v.w, 160, 1600);
  const margin = w * 0.08;
  return {
    x: clamp(v.x, MAP_SIZE - w - margin, margin),
    y: clamp(v.y, MAP_SIZE - w - margin, margin),
    w,
    h: w,
  };
}

function zoomView(v: ViewBox, factor: number): ViewBox {
  const nextW = clamp(v.w * factor, 160, 1600);
  return clampView({
    x: v.x + (v.w - nextW) / 2,
    y: v.y + (v.h - nextW) / 2,
    w: nextW,
    h: nextW,
  });
}

export function FestivalMap({ showFriends = false, currentUsername }: FestivalMapProps) {
  const { lang, t } = useLang();
  const crewLocations = useCrewLocations();
  const local = useLiveLocation();

  // Inside the app the provider owns the GPS watcher, so sharing keeps working
  // while the user is on another tab. The logged-out offline modal keeps a
  // local, non-uploading watcher.
  const gpsLocation = showFriends ? crewLocations.location : local.location;
  const sharing = showFriends ? crewLocations.sharing : local.isWatching;
  const locationError = showFriends ? crewLocations.error : local.error;
  const toggleSharing = () => {
    if (showFriends) {
      void (crewLocations.sharing ? crewLocations.stop() : crewLocations.start());
    } else {
      void (local.isWatching ? local.stopWatching() : local.startWatching());
    }
  };
  const friends = showFriends ? crewLocations.friends : [];

  const [filter, setFilter] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SelectedTarget | null>(null);
  const [previewInFestival, setPreviewInFestival] = useState(false);

  const [view, setView] = useState<ViewBox>(DEFAULT_VIEW);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    vx: number;
    vy: number;
    sx: number;
    sy: number;
  } | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ distance: number; w: number } | null>(null);

  const myCoords = useMemo(() => {
    if (previewInFestival) {
      return { lat: MAIN_STAGE_PREVIEW.lat, lon: MAIN_STAGE_PREVIEW.lon, isPreview: true };
    }
    if (gpsLocation) {
      return { lat: gpsLocation.latitude, lon: gpsLocation.longitude, isPreview: false };
    }
    return null;
  }, [gpsLocation, previewInFestival]);

  const myPoint = useMemo(
    () => (myCoords ? gpsToMapPoint(myCoords.lat, myCoords.lon) : null),
    [myCoords],
  );

  const outsideFestival = myCoords !== null && myPoint !== null && !myPoint.insideBounds;

  const visibleFriends = useMemo(
    () => (currentUsername ? friends.filter((f) => f.username !== currentUsername) : friends),
    [friends, currentUsername],
  );

  const normalizedQuery = query.trim().toLowerCase();

  const visibleServices = useMemo(() => {
    return SERVICE_POIS.filter((poi) => {
      const catMatch = filter === "all" || filter === poi.category;
      if (!catMatch) return false;
      if (!normalizedQuery) return true;
      return (
        poi.name.en.toLowerCase().includes(normalizedQuery) ||
        poi.name.ro.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [filter, normalizedQuery]);

  const visibleEditionPlaces = useMemo(() => {
    return EDITION_PLACES.filter((place) => {
      const catMatch = filter === "all" || filter === place.category;
      if (!catMatch) return false;
      if (!normalizedQuery) return true;
      return place.name.toLowerCase().includes(normalizedQuery);
    });
  }, [filter, normalizedQuery]);

  const showFriendMarkers = showFriends && (filter === "all" || filter === "friends");

  const editionCounts = useMemo(() => {
    const counts: Record<EditionCategory, number> = {
      stage: 0,
      restaurant: 0,
      experience: 0,
      fun: 0,
    };
    for (const p of EDITION_PLACES) counts[p.category] += 1;
    return counts;
  }, []);

  function focusOnCoords(lon: number, lat: number, size = 320) {
    const [x, y] = projectCoords([lon, lat]);
    setView(clampView({ x: x - size / 2, y: y - size / 2, w: size, h: size }));
  }

  function zoomBy(factor: number) {
    setView((prev) => zoomView(prev, factor));
  }

  function handleNearest(category: ServiceCategory) {
    setQuery("");
    // With no fix there is no "nearest": show the category instead of inventing
    // a ranking from a position the user is not at.
    if (!myCoords) {
      setFilter(category);
      return;
    }
    const nearest = findNearestPoi(myCoords.lat, myCoords.lon, category);
    if (!nearest) return;
    setFilter("all");
    setSelected({ kind: "service", poi: nearest.poi });
    focusOnCoords(nearest.poi.lon, nearest.poi.lat, 320);
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-marker]")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      // Second finger: stop panning, start pinching (the expected gesture on a
      // phone in a crowd; the +/− buttons stay for one-handed use).
      dragRef.current = null;
      const pts = [...pointersRef.current.values()];
      pinchRef.current = { distance: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), w: view.w };
      return;
    }
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      vx: view.x,
      vy: view.y,
      sx: view.w / Math.max(1, rect.width),
      sy: view.h / Math.max(1, rect.height),
    };
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    const pinch = pinchRef.current;
    if (pinch && pointersRef.current.size >= 2) {
      const pts = [...pointersRef.current.values()];
      const distance = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      const nextW = clamp((pinch.w * pinch.distance) / distance, 160, 1600);
      setView((prev) => clampView({ x: prev.x + (prev.w - nextW) / 2, y: prev.y + (prev.h - nextW) / 2, w: nextW, h: nextW }));
      return;
    }
    const d = dragRef.current;
    if (!d) return;
    setView((prev) => clampView({ ...prev, x: d.vx - (e.clientX - d.startX) * d.sx, y: d.vy - (e.clientY - d.startY) * d.sy }));
  }

  function onPointerUp(e: PointerEvent<SVGSVGElement>) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    dragRef.current = null;
  }

  // React registers wheel handlers passively, so preventDefault there is a
  // no-op and the page scrolls while the map zooms. Native listener instead.
  const svgRef = useRef<SVGSVGElement | null>(null);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: globalThis.WheelEvent) => {
      e.preventDefault();
      setView((prev) => zoomView(prev, e.deltaY < 0 ? 0.84 : 1.19));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  /** Real fix: show distances. Preview: say they are from the Main Stage. */
  const distanceOrigin = myCoords && !myCoords.isPreview ? myCoords : null;
  const previewOrigin = myCoords?.isPreview ? MAIN_STAGE_PREVIEW : null;
  const markerScale = view.w / MAP_SIZE;

  function editionCategoryLabel(cat: EditionCategory): string {
    switch (cat) {
      case "stage":
        return t("mapCategoryStage");
      case "restaurant":
        return t("mapCategoryRestaurant");
      case "experience":
        return t("mapCategoryExperience");
      case "fun":
        return t("mapCategoryFun");
    }
  }

  const listCount = visibleServices.length + visibleEditionPlaces.length;

  /**
   * Distances are only shown from a position the user actually has. With no
   * fix we say so instead of silently measuring from the Main Stage preview.
   * `~` because both the GPS and the illustrated pins are approximate.
   */
  function distanceNote(lat: number, lon: number): string {
    if (distanceOrigin) {
      const m = distanceMeters(distanceOrigin.lat, distanceOrigin.lon, lat, lon);
      return `${t("mapDistance")}: ~${m} m (~${walkingMinutes(m)} ${t("mapWalkMin")})`;
    }
    if (previewOrigin) {
      const m = distanceMeters(previewOrigin.lat, previewOrigin.lon, lat, lon);
      return `${t("mapDistanceFromPreview")}: ~${m} m (~${walkingMinutes(m)} ${t("mapWalkMin")})`;
    }
    return t("mapNeedLocation");
  }

  return (
    <section className="fmap-root" aria-label={t("mapTitle")}>
      <div className="fmap-header">
        <div>
          <h2>{t("mapTitle")}</h2>
          <p className="fmap-hint">{t("mapOfflineHint")}</p>
        </div>
      </div>

      {/* Water and medical pins come from an illustrated plan, not the
          organizer's coordinates. That has to be visible, not a footnote. */}
      <p className="fmap-warning" role="note">
        ⚠️ {t("mapProvisional")}
      </p>

      {/* Quick safety & GPS actions */}
      <div className="fmap-actions">
        <button
          type="button"
          className="fmap-action water"
          onClick={() => handleNearest("water")}
        >
          💧 {t("mapNearestWater")}
        </button>
        <button
          type="button"
          className="fmap-action medical"
          onClick={() => handleNearest("medical")}
        >
          ✚ {t("mapNearestMedical")}
        </button>
        <button
          type="button"
          className={`fmap-action ${sharing ? "gps-on" : ""}`}
          aria-pressed={sharing}
          onClick={toggleSharing}
        >
          📍 {sharing ? t("mapStopGps") : t("mapStartGps")}
        </button>
        {myPoint && myPoint.insideBounds && myCoords && (
          <button
            type="button"
            className="fmap-action"
            onClick={() => focusOnCoords(myCoords.lon, myCoords.lat, 320)}
          >
            🎯 {t("mapCenterMe")}
          </button>
        )}
        {!myCoords && (
          <button
            type="button"
            className="fmap-action"
            onClick={() => {
              setPreviewInFestival(true);
              focusOnCoords(MAIN_STAGE_PREVIEW.lon, MAIN_STAGE_PREVIEW.lat, 420);
            }}
          >
            🐚 {t("mapDemoMode")}
          </button>
        )}
      </div>

      {locationError && (
        <p className="auth-error" role="alert">
          {locationError}
        </p>
      )}

      {outsideFestival && !previewInFestival && (
        <div className="fmap-banner" role="status">
          <span>{t("mapOutsideFestival")}</span>
          <button
            type="button"
            className="fmap-action"
            onClick={() => {
              setPreviewInFestival(true);
              focusOnCoords(MAIN_STAGE_PREVIEW.lon, MAIN_STAGE_PREVIEW.lat, 420);
            }}
          >
            🐚 {t("mapDemoMode")}
          </button>
        </div>
      )}

      {/* Filter pills + search */}
      <div className="fmap-controls-bar">
        <div className="fmap-toolbar">
          {(
            [
              ["all", t("mapFilterAll")],
              ["water", `💧 ${t("mapFilterWater")}`],
              ["medical", `✚ ${t("mapFilterMedical")}`],
              ...(showFriends ? ([["friends", `👥 ${t("mapFilterFriends")}`]] as const) : []),
              ["stage", `🎵 ${t("mapFilterStages")} (${editionCounts.stage})`],
              ["restaurant", `🍔 ${t("mapFilterFood")} (${editionCounts.restaurant})`],
              ["experience", `✨ ${t("mapFilterExperiences")} (${editionCounts.experience})`],
              ["fun", `🎡 ${t("mapFilterFun")} (${editionCounts.fun})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`fmap-pill ${filter === key ? "active" : ""}`}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          className="fmap-search"
          value={query}
          placeholder={t("mapSearchPlaceholder").replace(
            "{n}",
            String(EDITION_PLACES.length + SERVICE_POIS.length),
          )}
          aria-label={t("mapSearchLabel")}
          onChange={(e) => {
            const next = e.currentTarget.value;
            setQuery(next);
            if (next.trim() && filter !== "all") {
              setFilter("all");
            }
          }}
        />
      </div>

      {/* Vector Minimap + Places Directory */}
      <div className="fmap-layout">
        <div className="fmap-canvas-wrap">
          <svg
            className="fmap-svg"
            ref={svgRef}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            role="img"
            aria-label={t("mapTitle")}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {/* Permanent OSM venue geography layer */}
            <g id="osm-base">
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
              {OSM_AREA_LABELS.map((lbl) => (
                <text
                  key={lbl.text}
                  x={lbl.x}
                  y={lbl.y}
                  textAnchor="middle"
                  fill="#688a70"
                  fontSize="10"
                  fontWeight="800"
                  letterSpacing="1"
                  pointerEvents="none"
                >
                  {lbl.text}
                </text>
              ))}
            </g>

            {/* Edition-specific places layer (72 features from edition-features.geojson) */}
            <g id="edition-places">
              {visibleEditionPlaces.map((place) => {
                const [x, y] = projectCoords([place.lon, place.lat]);
                const isSelected =
                  selected?.kind === "edition" && selected.place.id === place.id;
                return (
                  <g
                    key={place.id}
                    data-marker="edition"
                    transform={`translate(${x} ${y}) scale(${markerScale})`}
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelected({ kind: "edition", place })}
                  >
                    <circle
                      r={isSelected ? 12 : 9}
                      fill={EDITION_COLORS[place.category]}
                      stroke={isSelected ? "#17382e" : "#ffffff"}
                      strokeWidth={isSelected ? 3 : 2.2}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#17382e"
                      fontWeight="900"
                      fontSize={place.legendNumber > 9 ? 7 : 8}
                      pointerEvents="none"
                    >
                      {place.legendNumber}
                    </text>
                    <title>{place.name}</title>
                  </g>
                );
              })}
            </g>

            {/* Provisional water & medical service stations */}
            <g id="service-pois">
              {visibleServices.map((poi) => {
                const [x, y] = projectCoords([poi.lon, poi.lat]);
                const isSelected = selected?.kind === "service" && selected.poi.id === poi.id;
                const isMedical = poi.category === "medical";
                return (
                  <g
                    key={poi.id}
                    data-marker="service"
                    transform={`translate(${x} ${y}) scale(${markerScale})`}
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelected({ kind: "service", poi })}
                  >
                    {isMedical && (
                      <circle r={isSelected ? 22 : 17} fill="#ef4444" opacity="0.2" />
                    )}
                    {isSelected && (
                      <circle r="19" fill="none" stroke="#0f172a" strokeWidth="2.5" />
                    )}
                    <circle
                      r="13"
                      fill={isMedical ? "#dc2626" : "#0284c7"}
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    <text
                      y={isMedical ? 5 : 4.5}
                      textAnchor="middle"
                      fontSize={isMedical ? 14 : 12}
                      fontWeight="900"
                      fill="#ffffff"
                      pointerEvents="none"
                    >
                      {isMedical ? "✚" : "💧"}
                    </text>
                    <title>{poi.name[lang]}</title>
                  </g>
                );
              })}
            </g>

            {/* Crew friends layer */}
            {showFriendMarkers && (
              <g id="crew-friends">
                {visibleFriends.map((friend) => {
                  const [x, y] = projectCoords([friend.lon, friend.lat]);
                  const color = friendColor(friend.user_id);
                  const stale = isStale(friend.updated_at);
                  const isSelected =
                    selected?.kind === "friend" && selected.friend.user_id === friend.user_id;
                  return (
                    <g
                      key={friend.user_id}
                      data-marker="friend"
                      transform={`translate(${x} ${y}) scale(${markerScale})`}
                      style={{ cursor: "pointer", opacity: stale ? 0.6 : 1 }}
                      onClick={() => setSelected({ kind: "friend", friend })}
                    >
                      {isSelected && (
                        <circle r="20" fill="none" stroke="#0f172a" strokeWidth="2.5" />
                      )}
                      <circle
                        r="13"
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth="2.5"
                        strokeDasharray={stale ? "4 3" : undefined}
                      />
                      <text
                        y="4"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill="#ffffff"
                        pointerEvents="none"
                      >
                        {initials(friend.display_name || friend.username)}
                      </text>
                      <text
                        y="24"
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="700"
                        fill="#0f172a"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                        paintOrder="stroke"
                        pointerEvents="none"
                      >
                        {friend.display_name}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Own live position */}
            {myPoint && (myPoint.insideBounds || previewInFestival) && (
              <g transform={`translate(${myPoint.x} ${myPoint.y}) scale(${markerScale})`}>
                <circle r="18" fill="#2563eb" opacity="0.22" />
                <circle r="8.5" fill="#2563eb" stroke="#ffffff" strokeWidth="2.5" />
                <text
                  y="-13"
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="800"
                  fill="#1d4ed8"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                  paintOrder="stroke"
                  pointerEvents="none"
                >
                  {t("you").toUpperCase()}
                </text>
              </g>
            )}
          </svg>

          <div className="fmap-north" aria-hidden="true">
            ↑<span>N</span>
          </div>

          <div className="fmap-zoom-controls">
            <button type="button" aria-label={t("mapZoomIn")} onClick={() => zoomBy(0.75)}>
              +
            </button>
            <button type="button" aria-label={t("mapZoomOut")} onClick={() => zoomBy(1.33)}>
              −
            </button>
            <button
              type="button"
              aria-label={t("mapResetView")}
              onClick={() => setView(DEFAULT_VIEW)}
            >
              ⟲
            </button>
          </div>

          <div className="fmap-key">
            <span>
              <i className="key-venue" /> OSM venue
            </span>
            <span>
              <i className="key-road" /> Streets
            </span>
            <span>
              <i className="key-rail" /> Railway
            </span>
          </div>
        </div>

        {/* Places directory */}
        <aside className="fmap-directory" aria-label={t("mapPlacesCount")}>
          <div className="fmap-directory-head">
            <span>{t("mapPlacesCount").toUpperCase()}</span>
            <span>{listCount}</span>
          </div>
          <div className="fmap-directory-list">
            {listCount === 0 && <p className="fmap-empty">{t("mapNoMatches")}</p>}
            {visibleServices.map((poi) => (
              <button
                key={poi.id}
                type="button"
                className="fmap-dir-row"
                onClick={() => {
                  setSelected({ kind: "service", poi });
                  focusOnCoords(poi.lon, poi.lat, 320);
                }}
              >
                <span
                  className="fmap-dir-badge"
                  style={{
                    background: poi.category === "medical" ? "#dc2626" : "#0284c7",
                    color: "#fff",
                  }}
                >
                  {poi.category === "medical" ? "✚" : "💧"}
                </span>
                <span className="fmap-dir-text">
                  <strong>{poi.name[lang]}</strong>
                  <small>
                    {poi.category === "medical"
                      ? t("mapCategoryMedical")
                      : t("mapCategoryWater")}
                  </small>
                </span>
              </button>
            ))}
            {visibleEditionPlaces.map((place) => (
              <button
                key={place.id}
                type="button"
                className="fmap-dir-row"
                onClick={() => {
                  setSelected({ kind: "edition", place });
                  focusOnCoords(place.lon, place.lat, 280);
                }}
              >
                <span
                  className="fmap-dir-badge"
                  style={{ background: EDITION_COLORS[place.category], color: "#17382e" }}
                >
                  {place.legendNumber}
                </span>
                <span className="fmap-dir-text">
                  <strong>{place.name}</strong>
                  <small>{editionCategoryLabel(place.category)}</small>
                </span>
              </button>
            ))}
          </div>
        </aside>
      </div>

      {/* Selected POI / Edition Place / Friend detail card */}
      {selected && (
        <div className="fmap-card" role="region" aria-live="polite">
          <div>
            {selected.kind === "service" ? (
              <>
                <span className={`fmap-card-badge ${selected.poi.category}`}>
                  {selected.poi.category === "water"
                    ? t("mapCategoryWater")
                    : t("mapCategoryMedical")}
                </span>
                <h3>{selected.poi.name[lang]}</h3>
                <p>{selected.poi.description[lang]}</p>
                <p className="fmap-card-meta">{distanceNote(selected.poi.lat, selected.poi.lon)}</p>
                <p className="fmap-card-note">{t("mapProvisionalShort")}</p>
              </>
            ) : selected.kind === "edition" ? (
              <>
                <span className={`fmap-card-badge ${selected.place.category}`}>
                  {editionCategoryLabel(selected.place.category)} · #{selected.place.legendNumber}
                </span>
                <h3>{selected.place.name}</h3>
                <p>{selected.place.notes || t("mapApproxNotice")}</p>
                <p className="fmap-card-meta">
                  {distanceNote(selected.place.lat, selected.place.lon)}
                </p>
              </>
            ) : (
              <>
                <span className="fmap-card-badge friend">{t("mapCategoryFriend")}</span>
                <h3>{selected.friend.display_name}</h3>
                <p>@{selected.friend.username}</p>
                <p className="fmap-card-meta">
                  {isStale(selected.friend.updated_at)
                    ? `${t("mapLastSeen")} ${new Date(selected.friend.updated_at).toLocaleTimeString()}`
                    : distanceNote(selected.friend.lat, selected.friend.lon)}
                </p>
                <p className="fmap-card-note">
                  {t("mapUpdated")}: {new Date(selected.friend.updated_at).toLocaleTimeString()}
                  {isStale(selected.friend.updated_at) ? ` · ${t("mapStaleHint")}` : ""}
                </p>
              </>
            )}
          </div>
          <button
            type="button"
            className="fmap-card-close"
            onClick={() => setSelected(null)}
          >
            {t("mapClose")}
          </button>
        </div>
      )}

      {/* Crew friends quick-jump strip */}
      {showFriends && (
        <div className="fmap-friends-strip">
          <span className="fmap-hint">
            👥 {visibleFriends.length} {t("mapFriendsCount")}
          </span>
          {visibleFriends.length === 0 ? (
            <span className="fmap-hint">· {t("mapNoFriendsLoc")}</span>
          ) : (
            visibleFriends.map((friend) => (
              <button
                key={friend.user_id}
                type="button"
                className={`fmap-friend-chip ${isStale(friend.updated_at) ? "stale" : ""}`}
                onClick={() => {
                  setSelected({ kind: "friend", friend });
                  focusOnCoords(friend.lon, friend.lat, 320);
                }}
              >
                <span
                  className="fmap-friend-dot"
                  style={{ background: friendColor(friend.user_id) }}
                >
                  {initials(friend.display_name || friend.username)}
                </span>
                {friend.display_name}
                {isStale(friend.updated_at) && (
                  <small className="fmap-friend-stale">{t("mapLastSeenShort")}</small>
                )}
              </button>
            ))
          )}
        </div>
      )}

      <footer className="fmap-attribution">{t("mapOsmAttribution")}</footer>
    </section>
  );
}
