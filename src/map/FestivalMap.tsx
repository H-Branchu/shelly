import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { locationApi, STORAGE_PREFIX, type CrewMemberLocation } from "../api";
import { useLang } from "../auth/i18n";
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
  /** True when inside <AuthGate> + <CrewGate> so crew friends are shown and synced. */
  showFriends?: boolean;
  currentUsername?: string;
  online?: boolean;
};

const CREW_LOCATIONS_KEY = `${STORAGE_PREFIX}crewLocations`;
const FRIEND_POLL_MS = 15_000;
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
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SelectedTarget | null>(null);
  const [previewInFestival, setPreviewInFestival] = useState(false);
  const [friends, setFriends] = useState<CrewMemberLocation[]>(() =>
    showFriends ? readCachedFriends() : [],
  );

  const [view, setView] = useState<ViewBox>(DEFAULT_VIEW);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    vx: number;
    vy: number;
    sx: number;
    sy: number;
  } | null>(null);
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
    () =>
      friends.filter((f) => !(myCoords && currentUsername && f.username === currentUsername)),
    [friends, myCoords, currentUsername],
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
    setView({
      x: x - size / 2,
      y: y - size / 2,
      w: size,
      h: size,
    });
  }

  function zoomBy(factor: number) {
    setView((prev) => {
      const nextW = clamp(prev.w * factor, 160, 1600);
      return {
        x: prev.x + (prev.w - nextW) / 2,
        y: prev.y + (prev.h - nextW) / 2,
        w: nextW,
        h: nextW,
      };
    });
  }

  function handleNearest(category: ServiceCategory) {
    const origin = myCoords ?? MAIN_STAGE_PREVIEW;
    const nearest = findNearestPoi(origin.lat, origin.lon, category);
    if (!nearest) return;
    setFilter("all");
    setQuery("");
    setSelected({ kind: "service", poi: nearest.poi });
    focusOnCoords(nearest.poi.lon, nearest.poi.lat, 320);
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-marker]")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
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
    const d = dragRef.current;
    if (!d) return;
    setView((prev) => ({
      ...prev,
      x: d.vx - (e.clientX - d.startX) * d.sx,
      y: d.vy - (e.clientY - d.startY) * d.sy,
    }));
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  function onWheel(e: WheelEvent<SVGSVGElement>) {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 0.84 : 1.19);
  }

  const originForDistance = myCoords ?? MAIN_STAGE_PREVIEW;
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

  return (
    <section className="fmap-root" aria-label={t("mapTitle")}>
      <div className="fmap-header">
        <div>
          <h2>{t("mapTitle")}</h2>
          <p className="fmap-hint">{t("mapOfflineHint")}</p>
        </div>
        <span className="fmap-approx-pill">{t("mapApproxNotice")}</span>
      </div>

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
          className={`fmap-action ${isWatching ? "gps-on" : ""}`}
          onClick={() => void (isWatching ? stopWatching() : startWatching())}
        >
          📍 {isWatching ? t("mapStopGps") : t("mapStartGps")}
        </button>
        {myPoint && myPoint.insideBounds && (
          <button
            type="button"
            className="fmap-action"
            onClick={() => focusOnCoords(myCoords!.lon, myCoords!.lat, 320)}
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
        <div className="fmap-toolbar" role="tablist">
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
          placeholder={t("mapSearchPlaceholder")}
          aria-label={t("mapSearchPlaceholder")}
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
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            role="img"
            aria-label={t("mapTitle")}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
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
                  const isSelected =
                    selected?.kind === "friend" && selected.friend.user_id === friend.user_id;
                  return (
                    <g
                      key={friend.user_id}
                      data-marker="friend"
                      transform={`translate(${x} ${y}) scale(${markerScale})`}
                      style={{ cursor: "pointer" }}
                      onClick={() => setSelected({ kind: "friend", friend })}
                    >
                      {isSelected && (
                        <circle r="20" fill="none" stroke="#0f172a" strokeWidth="2.5" />
                      )}
                      <circle r="13" fill={color} stroke="#ffffff" strokeWidth="2.5" />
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
            ) : selected.kind === "edition" ? (
              <>
                <span className={`fmap-card-badge ${selected.place.category}`}>
                  {editionCategoryLabel(selected.place.category)} · #{selected.place.legendNumber}
                </span>
                <h3>{selected.place.name}</h3>
                <p>{selected.place.notes || t("mapApproxNotice")}</p>
                {(() => {
                  const m = distanceMeters(
                    originForDistance.lat,
                    originForDistance.lon,
                    selected.place.lat,
                    selected.place.lon,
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
              </button>
            ))
          )}
        </div>
      )}

      <footer className="fmap-attribution">{t("mapOsmAttribution")}</footer>
    </section>
  );
}
