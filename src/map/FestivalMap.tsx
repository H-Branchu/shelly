import { useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { locationApi, STORAGE_PREFIX, type CrewMemberLocation } from "../api";
import { useLang } from "../auth/i18n";
import { useLiveLocation } from "../useLiveLocation";
import {
  distanceMeters,
  FESTIVAL_POIS,
  findNearestPoi,
  gpsToMapPoint,
  MAIN_STAGE_PREVIEW,
  MAP_HEIGHT,
  MAP_WIDTH,
  walkingMinutes,
  type FestivalPoi,
  type PoiCategory,
} from "./festivalData";
import "./map.css";

type FilterMode = "all" | "water" | "medical" | "friends" | "stages";

type SelectedTarget =
  | { kind: "poi"; poi: FestivalPoi }
  | { kind: "friend"; friend: CrewMemberLocation };

type FestivalMapProps = {
  /** True when inside <AuthGate> + <CrewGate> so crew friends are shown and synced. */
  showFriends?: boolean;
  currentUsername?: string;
  online?: boolean;
};

const CREW_LOCATIONS_KEY = `${STORAGE_PREFIX}crewLocations`;
const FRIEND_POLL_MS = 15_000;
const FRIEND_COLORS = ["#16a34a", "#ea580c", "#0284c7", "#9333ea", "#db2777", "#0d9488", "#ca8a04", "#4f46e5"];

function readCachedFriends(): CrewMemberLocation[] {
  try {
    const raw = localStorage.getItem(CREW_LOCATIONS_KEY);
    return raw ? (JSON.parse(raw) as CrewMemberLocation[]) : [];
  } catch {
    return [];
  }
}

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

export function FestivalMap({
  showFriends = false,
  currentUsername,
  online = false,
}: FestivalMapProps) {
  const { lang, t } = useLang();
  const { location: gpsLocation, isWatching, startWatching, stopWatching } = useLiveLocation();

  const [filter, setFilter] = useState<FilterMode>("all");
  const [selected, setSelected] = useState<SelectedTarget | null>(null);
  const [previewInFestival, setPreviewInFestival] = useState(false);
  const [friends, setFriends] = useState<CrewMemberLocation[]>(() =>
    showFriends ? readCachedFriends() : [],
  );

  // Pan/zoom viewport in SVG coordinates
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );
  const lastUploadedRef = useRef<number>(0);

  // Sync live GPS to backend when logged in & online (throttled to every 10s).
  useEffect(() => {
    if (!showFriends || !online || !gpsLocation) return;
    const now = Date.now();
    if (now - lastUploadedRef.current < 10_000) return;
    lastUploadedRef.current = now;
    void locationApi
      .update(gpsLocation.latitude, gpsLocation.longitude, gpsLocation.accuracy)
      .catch(() => {
        // Offline-first: ignore transient upload failures.
      });
  }, [showFriends, online, gpsLocation]);

  // Poll crew friends' locations when logged in & online; cache for offline viewing.
  useEffect(() => {
    if (!showFriends || !online) return;
    let cancelled = false;
    const fetchFriends = async () => {
      try {
        const list = await locationApi.crewLocations();
        if (cancelled) return;
        setFriends(list);
        localStorage.setItem(CREW_LOCATIONS_KEY, JSON.stringify(list));
      } catch {
        // Keep showing cached crew locations on network failure.
      }
    };
    void fetchFriends();
    const timer = window.setInterval(() => void fetchFriends(), FRIEND_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [showFriends, online]);

  // Effective user coordinates: either real GPS or preview at Main Stage.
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

  // Exclude self from friend markers when own live dot is already active.
  const visibleFriends = useMemo(
    () =>
      friends.filter((f) => !(myCoords && currentUsername && f.username === currentUsername)),
    [friends, myCoords, currentUsername],
  );

  const visiblePois = useMemo(() => {
    return FESTIVAL_POIS.filter((poi) => {
      if (filter === "all") return true;
      if (filter === "water") return poi.category === "water";
      if (filter === "medical") return poi.category === "medical";
      if (filter === "stages") return poi.category === "stage" || poi.category === "facility";
      return false; // "friends" filter hides POIs
    });
  }, [filter]);

  const showFriendMarkers = showFriends && (filter === "all" || filter === "friends");

  function centerOnPoint(x: number, y: number, targetZoom = 1.5) {
    const z = clamp(targetZoom, 1, 3);
    const maxPanX = (MAP_WIDTH * (z - 1)) / (2 * z);
    const maxPanY = (MAP_HEIGHT * (z - 1)) / (2 * z);
    setZoom(z);
    setPan({
      x: clamp(MAP_WIDTH / 2 - x, -maxPanX, maxPanX),
      y: clamp(MAP_HEIGHT / 2 - y, -maxPanY, maxPanY),
    });
  }

  function handleNearest(category: Extract<PoiCategory, "water" | "medical">) {
    const origin = myCoords ?? MAIN_STAGE_PREVIEW;
    const nearest = findNearestPoi(origin.lat, origin.lon, category);
    if (!nearest) return;
    setFilter("all");
    setSelected({ kind: "poi", poi: nearest.poi });
    const pt = gpsToMapPoint(nearest.poi.lat, nearest.poi.lon);
    centerOnPoint(pt.x, pt.y, 1.55);
  }

  function handleResetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    if ((e.target as HTMLElement).closest("[data-marker]")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    if (!dragRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = MAP_WIDTH / Math.max(1, rect.width) / zoom;
    const scaleY = MAP_HEIGHT / Math.max(1, rect.height) / zoom;
    const dx = (e.clientX - dragRef.current.startX) * scaleX;
    const dy = (e.clientY - dragRef.current.startY) * scaleY;
    const maxPanX = (MAP_WIDTH * (zoom - 1)) / (2 * zoom) + 80;
    const maxPanY = (MAP_HEIGHT * (zoom - 1)) / (2 * zoom) + 60;
    setPan({
      x: clamp(dragRef.current.origX + dx, -maxPanX, maxPanX),
      y: clamp(dragRef.current.origY + dy, -maxPanY, maxPanY),
    });
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  function onWheel(e: WheelEvent<SVGSVGElement>) {
    e.preventDefault();
    const nextZoom = clamp(zoom + (e.deltaY < 0 ? 0.2 : -0.2), 1, 3);
    setZoom(nextZoom);
    if (nextZoom === 1) setPan({ x: 0, y: 0 });
  }

  const originForDistance = myCoords ?? MAIN_STAGE_PREVIEW;

  return (
    <section className="fmap-root" aria-label={t("mapTitle")}>
      <div className="fmap-header">
        <h2>{t("mapTitle")}</h2>
        <p className="fmap-hint">{t("mapOfflineHint")}</p>
      </div>

      {/* Category filters */}
      <div className="fmap-toolbar" role="tablist">
        {(
          [
            ["all", t("mapFilterAll")],
            ["water", `💧 ${t("mapFilterWater")}`],
            ["medical", `✚ ${t("mapFilterMedical")}`],
            ...(showFriends ? ([["friends", `👥 ${t("mapFilterFriends")}`]] as const) : []),
            ["stages", `🎵 ${t("mapFilterStages")}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`fmap-pill ${filter === key ? "active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Quick actions */}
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
          className={`fmap-action ${isWatching ? "gps-on" : ""}`}
          onClick={() => void (isWatching ? stopWatching() : startWatching())}
        >
          📍 {isWatching ? t("mapStopGps") : t("mapStartGps")}
        </button>
        {myPoint && myPoint.insideBounds && (
          <button
            type="button"
            className="fmap-action"
            onClick={() => centerOnPoint(myPoint.x, myPoint.y, 1.5)}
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
              const pt = gpsToMapPoint(MAIN_STAGE_PREVIEW.lat, MAIN_STAGE_PREVIEW.lon);
              centerOnPoint(pt.x, pt.y, 1.25);
            }}
          >
            🐚 {t("mapDemoMode")}
          </button>
        )}
      </div>

      {outsideFestival && !previewInFestival && (
        <div className="fmap-banner" role="status">
          <span>{t("mapOutsideFestival")}</span>
          <button
            type="button"
            className="fmap-action"
            onClick={() => setPreviewInFestival(true)}
          >
            🐚 {t("mapDemoMode")}
          </button>
        </div>
      )}

      {/* Interactive SVG festival map */}
      <div className="fmap-canvas-wrap">
        <svg
          className="fmap-svg"
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
        >
          <g
            transform={`translate(${MAP_WIDTH / 2}, ${MAP_HEIGHT / 2}) scale(${zoom}) translate(${-MAP_WIDTH / 2 + pan.x}, ${-MAP_HEIGHT / 2 + pan.y})`}
          >
            {/* Festival grounds lawn */}
            <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="#e9edc9" />

            {/* Beach sand strip (South / East shoreline) */}
            <path
              d="M 0 515 Q 320 480 650 520 T 1000 470 L 1000 720 L 0 720 Z"
              fill="#f3dfb6"
            />

            {/* Black Sea water */}
            <path
              d="M 0 605 Q 300 570 650 610 T 1000 565 L 1000 720 L 0 720 Z"
              fill="#38bdf8"
              opacity="0.88"
            />
            <path
              d="M 0 620 Q 300 585 650 625 T 1000 580"
              fill="none"
              stroke="#bae6fd"
              strokeWidth="4"
              strokeDasharray="14 10"
            />
            <text x="520" y="672" fill="#0c4a6e" fontSize="22" fontWeight="700" opacity="0.85">
              BLACK SEA · COSTINEȘTI
            </text>

            {/* Festival walkways */}
            <path
              d="M 180 310 L 520 330 L 820 120 M 520 330 L 670 500 M 180 140 L 180 310 L 390 500"
              fill="none"
              stroke="#d6d3c4"
              strokeWidth="22"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 180 310 L 520 330 L 820 120 M 520 330 L 670 500 M 180 140 L 180 310 L 390 500"
              fill="none"
              stroke="#fefce8"
              strokeWidth="3"
              strokeDasharray="10 10"
              strokeLinecap="round"
            />

            {/* Stage footprints */}
            <rect x="115" y="270" width="110" height="72" rx="14" fill="#7e22ce" opacity="0.18" />
            <rect x="120" y="90" width="95" height="60" rx="12" fill="#9333ea" opacity="0.16" />
            <rect x="345" y="475" width="95" height="58" rx="12" fill="#6b21a8" opacity="0.16" />

            {/* POI markers */}
            {visiblePois.map((poi) => {
              const { x, y } = gpsToMapPoint(poi.lat, poi.lon);
              const isSelected = selected?.kind === "poi" && selected.poi.id === poi.id;
              return (
                <g
                  key={poi.id}
                  data-marker="poi"
                  transform={`translate(${x}, ${y})`}
                  style={{ cursor: "pointer" }}
                  onClick={() => setSelected({ kind: "poi", poi })}
                >
                  {poi.category === "medical" && (
                    <circle r={isSelected ? 28 : 23} fill="#ef4444" opacity="0.2" />
                  )}
                  {isSelected && (
                    <circle r="24" fill="none" stroke="#0f172a" strokeWidth="3" />
                  )}
                  {poi.category === "water" && (
                    <>
                      <circle r="16" fill="#0284c7" stroke="#fff" strokeWidth="2.5" />
                      <text y="5" textAnchor="middle" fontSize="15" fill="#fff">
                        💧
                      </text>
                    </>
                  )}
                  {poi.category === "medical" && (
                    <>
                      <circle r="17" fill="#dc2626" stroke="#fff" strokeWidth="2.5" />
                      <text y="6" textAnchor="middle" fontSize="17" fontWeight="900" fill="#fff">
                        ✚
                      </text>
                    </>
                  )}
                  {poi.category === "stage" && (
                    <>
                      <circle r="18" fill="#7e22ce" stroke="#fff" strokeWidth="2.5" />
                      <text y="6" textAnchor="middle" fontSize="16" fill="#fff">
                        🎵
                      </text>
                    </>
                  )}
                  {poi.category === "facility" && (
                    <>
                      <circle r="15" fill="#d97706" stroke="#fff" strokeWidth="2.5" />
                      <text y="5" textAnchor="middle" fontSize="14" fill="#fff">
                        ★
                      </text>
                    </>
                  )}
                  <text
                    y="30"
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="700"
                    fill="#0f172a"
                    stroke="#fff"
                    strokeWidth="3"
                    paintOrder="stroke"
                  >
                    {poi.name[lang]}
                  </text>
                </g>
              );
            })}

            {/* Crew friends markers */}
            {showFriendMarkers &&
              visibleFriends.map((friend) => {
                const { x, y } = gpsToMapPoint(friend.lat, friend.lon);
                const color = friendColor(friend.user_id);
                const isSelected =
                  selected?.kind === "friend" && selected.friend.user_id === friend.user_id;
                return (
                  <g
                    key={friend.user_id}
                    data-marker="friend"
                    transform={`translate(${x}, ${y})`}
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelected({ kind: "friend", friend })}
                  >
                    {isSelected && (
                      <circle r="24" fill="none" stroke="#0f172a" strokeWidth="3" />
                    )}
                    <circle r="16" fill={color} stroke="#fff" strokeWidth="3" />
                    <text
                      y="4.5"
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="800"
                      fill="#fff"
                    >
                      {initials(friend.display_name || friend.username)}
                    </text>
                    <text
                      y="30"
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill="#0f172a"
                      stroke="#fff"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {friend.display_name}
                    </text>
                  </g>
                );
              })}

            {/* Own live position */}
            {myPoint && (myPoint.insideBounds || previewInFestival) && (
              <g transform={`translate(${myPoint.x}, ${myPoint.y})`}>
                <circle r="22" fill="#2563eb" opacity="0.22" />
                <circle r="10" fill="#2563eb" stroke="#fff" strokeWidth="3" />
                <text
                  y="-16"
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="800"
                  fill="#1d4ed8"
                  stroke="#fff"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {t("you").toUpperCase()}
                </text>
              </g>
            )}
          </g>
        </svg>

        <div className="fmap-zoom-controls">
          <button
            type="button"
            aria-label={t("mapZoomIn")}
            onClick={() => setZoom((z) => clamp(z + 0.3, 1, 3))}
          >
            +
          </button>
          <button
            type="button"
            aria-label={t("mapZoomOut")}
            onClick={() => {
              const next = clamp(zoom - 0.3, 1, 3);
              setZoom(next);
              if (next === 1) setPan({ x: 0, y: 0 });
            }}
          >
            −
          </button>
          <button type="button" aria-label={t("mapResetView")} onClick={handleResetView}>
            ⟲
          </button>
        </div>
      </div>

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
                className="fmap-friend-chip"
                onClick={() => {
                  setSelected({ kind: "friend", friend });
                  const pt = gpsToMapPoint(friend.lat, friend.lon);
                  centerOnPoint(pt.x, pt.y, 1.5);
                }}
              >
                <span
                  className="fmap-friend-dot"
                  style={{ background: friendColor(friend.user_id) }}
                >
                  {initials(friend.display_name || friend.username)}
                </span>
                {friend.display_name}
              </button>
            ))
          )}
        </div>
      )}

      {/* Selected POI / Friend detail card */}
      {selected && (
        <div className="fmap-card" role="region" aria-live="polite">
          <div>
            {selected.kind === "poi" ? (
              <>
                <span className={`fmap-card-badge ${selected.poi.category}`}>
                  {selected.poi.category === "water"
                    ? t("mapCategoryWater")
                    : selected.poi.category === "medical"
                      ? t("mapCategoryMedical")
                      : selected.poi.category === "stage"
                        ? t("mapCategoryStage")
                        : t("mapCategoryFacility")}
                </span>
                <h3>{selected.poi.name[lang]}</h3>
                <p>{selected.poi.description[lang]}</p>
                {(() => {
                  const m = distanceMeters(
                    originForDistance.lat,
                    originForDistance.lon,
                    selected.poi.lat,
                    selected.poi.lon,
                  );
                  return (
                    <p className="fmap-card-meta">
                      {t("mapDistance")}: {m} m (~{walkingMinutes(m)} {t("mapWalkMin")})
                    </p>
                  );
                })()}
              </>
            ) : (
              <>
                <span className="fmap-card-badge friend">{t("mapCategoryFriend")}</span>
                <h3>{selected.friend.display_name}</h3>
                <p>@{selected.friend.username}</p>
                {(() => {
                  const m = distanceMeters(
                    originForDistance.lat,
                    originForDistance.lon,
                    selected.friend.lat,
                    selected.friend.lon,
                  );
                  return (
                    <p className="fmap-card-meta">
                      {t("mapDistance")}: {m} m (~{walkingMinutes(m)} {t("mapWalkMin")}) ·{" "}
                      {t("mapUpdated")}:{" "}
                      {new Date(selected.friend.updated_at).toLocaleTimeString()}
                    </p>
                  );
                })()}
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
    </section>
  );
}
