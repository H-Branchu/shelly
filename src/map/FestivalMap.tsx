import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { STORAGE_PREFIX, type CrewMeetupPin, type CrewMemberLocation } from "../api";
import { useLang } from "../auth/i18n";
import { shiftToFestival } from "../clock";
import { isStale, useCrewLocations } from "../crew/CrewLocationContext";
import { useLiveLocation } from "../useLiveLocation";
import {
  compassBearing,
  distanceMeters,
  EDITION_PLACES,
  findNearestPoi,
  fitPointsViewBox,
  gpsToMapPoint,
  MAIN_STAGE_PREVIEW,
  MAP_SIZE,
  matchesPlaceQuery,
  CREW_APART_METERS,
  maxCrewSpreadMeters,
  SERVICE_POIS,
  walkingMinutes,
  type EditionCategory,
  type EditionPlace,
  type ServiceCategory,
  type ServicePoi,
} from "./festivalData";
import {
  computeScaleBar,
  METERS_PER_SVG_UNIT,
  OSM_AREA_LABELS,
  OSM_BASE_PATHS,
  OSM_STREET_LABELS,
  projectCoords,
  SEA_LABEL,
  SEA_POLYGON_PATH,
  unprojectCoords,
} from "./venueBase";
import {
  CheckIcon,
  ChevronIcon,
  ClaudeBeacon,
  CloseIcon,
  CompassFitIcon,
  CrewIcon,
  EditionBuilding,
  FerrisIcon,
  FoodIcon,
  FriendBeacon,
  FullscreenIcon,
  GpsPinIcon,
  LocateMeIcon,
  MedicalCrossIcon,
  MeetupBeacon,
  MeetupPinIcon,
  MusicIcon,
  NorthArrowIcon,
  ResetViewIcon,
  ServiceBuilding,
  ShareIcon,
  ShellIcon,
  SparkleIcon,
  StarIcon,
  StageFootprint,
  TrashIcon,
  WarningIcon,
  WaterIcon,
  YouBeacon,
  ZoomInIcon,
  ZoomOutIcon,
} from "./MapBuildings";
import "./map.css";

type FilterMode =
  | "all"
  | "saved"
  | "water"
  | "medical"
  | "friends"
  | EditionCategory;

type SortMode = "plan" | "closest";

type SelectedTarget =
  | { kind: "service"; poi: ServicePoi }
  | { kind: "edition"; place: EditionPlace }
  | { kind: "friend"; friend: CrewMemberLocation }
  | { kind: "meetup"; meetup: CrewMeetupPin };

type ViewBox = { x: number; y: number; w: number; h: number };

type FestivalMapProps = {
  /**
   * True inside the app: draws crew friends, uses the shared location context,
   * and offers the "share my location" switch + shared crew meetup pin.
   * False in the logged-out offline modal, which keeps local GPS, favorites,
   * and a local meetup pin with zero network calls.
   */
  showFriends?: boolean;
  /** Used to leave my own dot out of the friends layer. */
  currentUsername?: string;
};

const FAVORITES_KEY = `${STORAGE_PREFIX}mapFavorites`;
const LOCAL_MEETUP_KEY = `${STORAGE_PREFIX}localMeetup`;
const MIN_VIEW_W = 140;
const MAX_VIEW_W = MAP_SIZE;
const NEAREST_ZOOM_W = Math.round(MIN_VIEW_W / 0.75);
const DEFAULT_VIEW_W = Math.round(MAP_SIZE * 0.75 ** 3);
const DEFAULT_VIEW: ViewBox = {
  x: Math.round((MAP_SIZE - DEFAULT_VIEW_W) / 2),
  y: Math.round((MAP_SIZE - DEFAULT_VIEW_W) / 2),
  w: DEFAULT_VIEW_W,
  h: DEFAULT_VIEW_W,
};

/**
 * Light deterministic repulsion on dense non-stage stalls so icons rarely overlap
 * while stages stay pinned at exact coordinates and stalls remain in their true rows.
 */
function spreadEditionPositions(places: readonly EditionPlace[]): Map<string, [number, number]> {
  const nodes = places.map((p) => {
    const [ox, oy] = projectCoords([p.lon, p.lat]);
    return { id: p.id, ox, oy, x: ox, y: oy, pinned: p.category === "stage" };
  });
  const minDist = 17;
  const maxShift = 11;

  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        if (a.pinned && b.pinned) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= minDist) continue;
        const ux = d > 0.01 ? dx / d : Math.cos((i + 1) * 1.7);
        const uy = d > 0.01 ? dy / d : Math.sin((i + 1) * 1.7);
        const push = (minDist - d) * 0.5;
        if (!a.pinned) {
          a.x = a.ox + clamp(a.x - ux * push - a.ox, -maxShift, maxShift);
          a.y = a.oy + clamp(a.y - uy * push - a.oy, -maxShift, maxShift);
        }
        if (!b.pinned) {
          b.x = b.ox + clamp(b.x + ux * push - b.ox, -maxShift, maxShift);
          b.y = b.oy + clamp(b.y + uy * push - b.oy, -maxShift, maxShift);
        }
      }
    }
  }

  return new Map(nodes.map((n) => [n.id, [n.x, n.y]]));
}

const SPREAD_EDITION_POSITIONS = spreadEditionPositions(EDITION_PLACES);

/** Just off the shore, a little north of the sea label. */
const CLAUDE_SPOT = [28.6492, 43.9632] as const;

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

function readFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function readLocalMeetup(): CrewMeetupPin | null {
  try {
    const raw = localStorage.getItem(LOCAL_MEETUP_KEY);
    return raw ? (JSON.parse(raw) as CrewMeetupPin) : null;
  } catch {
    return null;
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

/** Keep the viewBox inside the festival venue bounds: never zoom out past full-venue view. */
function clampView(v: ViewBox): ViewBox {
  const w = clamp(v.w, MIN_VIEW_W, MAX_VIEW_W);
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

function zoomView(v: ViewBox, factor: number, anchor?: { fx: number; fy: number }): ViewBox {
  const nextW = clamp(v.w * factor, MIN_VIEW_W, MAX_VIEW_W);
  const fx = anchor?.fx ?? 0.5;
  const fy = anchor?.fy ?? 0.5;
  return clampView({
    x: v.x + (v.w - nextW) * fx,
    y: v.y + (v.h - nextW) * fy,
    w: nextW,
    h: nextW,
  });
}

export function FestivalMap({ showFriends = false, currentUsername }: FestivalMapProps) {
  const { lang, t } = useLang();
  const crewLocations = useCrewLocations();
  const local = useLiveLocation();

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

  const [localMeetup, setLocalMeetup] = useState<CrewMeetupPin | null>(() =>
    showFriends ? null : readLocalMeetup(),
  );
  const activeMeetup = showFriends ? crewLocations.meetup : localMeetup;

  const [sortMode, setSortMode] = useState<SortMode>("plan");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SelectedTarget | null>(null);
  const [previewInFestival, setPreviewInFestival] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(readFavorites);
  const [droppingPin, setDroppingPin] = useState(false);
  const [meetupNoteDraft, setMeetupNoteDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);

  const [view, setView] = useState<ViewBox>(DEFAULT_VIEW);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    vx: number;
    vy: number;
    sx: number;
    sy: number;
    moved: boolean;
  } | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ distance: number; w: number } | null>(null);
  const suppressClickRef = useRef(false);

  const favSet = useMemo(() => new Set(favorites), [favorites]);

  useEffect(() => {
    if (selected?.kind === "meetup") {
      setMeetupNoteDraft(selected.meetup.note);
    }
  }, [selected]);

  function toggleFavorite(id: string) {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function saveMeetupPin(pin: { label: string; note?: string; lat: number; lon: number }) {
    if (showFriends) {
      await crewLocations.saveMeetup(pin);
      return;
    }
    const next: CrewMeetupPin = {
      label: pin.label,
      note: pin.note ?? "",
      lat: pin.lat,
      lon: pin.lon,
      set_by_name: t("you"),
      updated_at: new Date().toISOString(),
    };
    setLocalMeetup(next);
    try {
      localStorage.setItem(LOCAL_MEETUP_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  async function removeMeetupPin() {
    if (showFriends) {
      await crewLocations.clearMeetup();
    } else {
      setLocalMeetup(null);
      try {
        localStorage.removeItem(LOCAL_MEETUP_KEY);
      } catch {
        // ignore
      }
    }
    if (selected?.kind === "meetup") setSelected(null);
  }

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
  const distanceOrigin = myCoords && !myCoords.isPreview ? myCoords : null;
  const previewOrigin = myCoords?.isPreview ? MAIN_STAGE_PREVIEW : null;
  const activeOrigin = distanceOrigin ?? previewOrigin;

  const visibleFriends = useMemo(
    () =>
      friends.filter(
        (f) => !(currentUsername && f.username === currentUsername),
      ),
    [friends, currentUsername],
  );

  const crewSpreadMeters = useMemo(() => {
    const pts: Array<{ lat: number; lon: number }> = visibleFriends.map((f) => ({
      lat: f.lat,
      lon: f.lon,
    }));
    if (myCoords && myPoint?.insideBounds) {
      pts.push({ lat: myCoords.lat, lon: myCoords.lon });
    }
    return maxCrewSpreadMeters(pts);
  }, [visibleFriends, myCoords, myPoint]);

  const visibleServices = useMemo(() => {
    const items = SERVICE_POIS.filter((poi) => {
      const catMatch =
        filter === "all" ||
        filter === poi.category ||
        (filter === "saved" && favSet.has(poi.id));
      if (!catMatch) return false;
      return matchesPlaceQuery(query, [poi.name.en, poi.name.ro, poi.description[lang]]);
    });
    if (sortMode === "closest" && activeOrigin) {
      return [...items].sort(
        (a, b) =>
          distanceMeters(activeOrigin.lat, activeOrigin.lon, a.lat, a.lon) -
          distanceMeters(activeOrigin.lat, activeOrigin.lon, b.lat, b.lon),
      );
    }
    return items;
  }, [filter, favSet, query, lang, sortMode, activeOrigin]);

  const visibleEditionPlaces = useMemo(() => {
    const items = EDITION_PLACES.filter((place) => {
      const catMatch =
        filter === "all" ||
        filter === place.category ||
        (filter === "saved" && favSet.has(place.id));
      if (!catMatch) return false;
      return matchesPlaceQuery(query, [place.name, place.category], place.legendNumber);
    });
    if (sortMode === "closest" && activeOrigin) {
      return [...items].sort(
        (a, b) =>
          distanceMeters(activeOrigin.lat, activeOrigin.lon, a.lat, a.lon) -
          distanceMeters(activeOrigin.lat, activeOrigin.lon, b.lat, b.lon),
      );
    }
    return items;
  }, [filter, favSet, query, sortMode, activeOrigin]);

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

  /** Center target slightly above the middle when the floating inspector card is open. */
  function focusOnCoords(lon: number, lat: number, size = 320, withCardOffset = true) {
    const [x, y] = projectCoords([lon, lat]);
    const yBias = withCardOffset ? 0.39 : 0.5;
    setView(clampView({ x: x - size / 2, y: y - size * yBias, w: size, h: size }));
  }

  function zoomBy(factor: number, anchor?: { fx: number; fy: number }) {
    setView((prev) => zoomView(prev, factor, anchor));
  }

  function handleNearest(category: ServiceCategory) {
    setQuery("");
    setDroppingPin(false);
    if (!myCoords) {
      setFilter(category);
      return;
    }
    const nearest = findNearestPoi(myCoords.lat, myCoords.lon, category);
    if (!nearest) return;
    setFilter("all");
    setSelected({ kind: "service", poi: nearest.poi });
    focusOnCoords(nearest.poi.lon, nearest.poi.lat, NEAREST_ZOOM_W, true);
  }

  function handleFitCrew() {
    const pts: Array<{ lon: number; lat: number }> = visibleFriends.map((f) => ({
      lon: f.lon,
      lat: f.lat,
    }));
    if (myCoords && myPoint?.insideBounds) {
      pts.push({ lon: myCoords.lon, lat: myCoords.lat });
    }
    if (activeMeetup) {
      pts.push({ lon: activeMeetup.lon, lat: activeMeetup.lat });
    }
    if (pts.length === 0) return;
    setView(fitPointsViewBox(pts, 280));
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    if ((e.target as HTMLElement).closest("[data-marker]")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = {
        distance: Math.hypot(b.x - a.x, b.y - a.y),
        w: view.w,
      };
      dragRef.current = null;
      return;
    }

    if (e.button !== 0) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      vx: view.x,
      vy: view.y,
      sx: view.w / Math.max(1, rect.width),
      sy: view.h / Math.max(1, rect.height),
      moved: false,
    };
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist > 0 && pinchRef.current.distance > 0) {
        const nextW = clamp(pinchRef.current.w * (pinchRef.current.distance / dist), MIN_VIEW_W, MAX_VIEW_W);
        setView((prev) =>
          clampView({
            x: prev.x + (prev.w - nextW) / 2,
            y: prev.y + (prev.h - nextW) / 2,
            w: nextW,
            h: nextW,
          }),
        );
      }
      return;
    }

    const d = dragRef.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 5) {
      d.moved = true;
      suppressClickRef.current = true;
    }
    setView((prev) =>
      clampView({
        ...prev,
        x: d.vx - (e.clientX - d.startX) * d.sx,
        y: d.vy - (e.clientY - d.startY) * d.sy,
      }),
    );
  }

  function onPointerUp(e: PointerEvent<SVGSVGElement>) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (dragRef.current?.moved) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    dragRef.current = null;
  }

  function onSvgClick(e: MouseEvent<SVGSVGElement>) {
    if (suppressClickRef.current) return;
    if ((e.target as HTMLElement).closest("[data-marker]")) return;

    if (droppingPin) {
      const rect = e.currentTarget.getBoundingClientRect();
      const svgX = view.x + ((e.clientX - rect.left) / Math.max(1, rect.width)) * view.w;
      const svgY = view.y + ((e.clientY - rect.top) / Math.max(1, rect.height)) * view.h;
      const { lon, lat } = unprojectCoords([svgX, svgY]);
      setDroppingPin(false);
      const pinPayload = { label: t("mapCustomSpot"), note: "", lat, lon };
      void saveMeetupPin(pinPayload);
      setSelected({
        kind: "meetup",
        meetup: {
          ...pinPayload,
          set_by_name: t("you"),
          updated_at: new Date().toISOString(),
        },
      });
    }
  }

  function onSvgDoubleClick(e: MouseEvent<SVGSVGElement>) {
    if ((e.target as HTMLElement).closest("[data-marker]")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const fy = (e.clientY - rect.top) / Math.max(1, rect.height);
    zoomBy(0.65, { fx, fy });
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = view.w * 0.14;
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setView((v) => clampView({ ...v, y: v.y - step }));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setView((v) => clampView({ ...v, y: v.y + step }));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setView((v) => clampView({ ...v, x: v.x - step }));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setView((v) => clampView({ ...v, x: v.x + step }));
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomBy(0.75);
    } else if (e.key === "-") {
      e.preventDefault();
      zoomBy(1.33);
    } else if (e.key === "0") {
      e.preventDefault();
      setView(DEFAULT_VIEW);
    } else if (e.key === "Escape") {
      if (droppingPin) setDroppingPin(false);
      else if (selected) setSelected(null);
      else if (fullscreen) setFullscreen(false);
    }
  }

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: globalThis.WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const fx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const fy = (e.clientY - rect.top) / Math.max(1, rect.height);
      setView((prev) => zoomView(prev, e.deltaY < 0 ? 0.84 : 1.19, { fx, fy }));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  const markerScale = view.w / MAP_SIZE;
  const buildingScale = clamp(Math.pow(markerScale, 0.72) * 0.78, 0.28, 0.78);
  const beaconScale = markerScale * 1.25;
  const scaleBar = computeScaleBar(view.w);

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

  function distanceNote(lat: number, lon: number): string {
    const bearing = activeOrigin ? compassBearing(activeOrigin.lat, activeOrigin.lon, lat, lon) : null;
    if (distanceOrigin && bearing) {
      const m = distanceMeters(distanceOrigin.lat, distanceOrigin.lon, lat, lon);
      return `${t("mapDistance")}: ~${m} m (~${walkingMinutes(m)} ${t("mapWalkMin")}) · ${bearing.arrow} ${bearing.cardinal}`;
    }
    if (previewOrigin && bearing) {
      const m = distanceMeters(previewOrigin.lat, previewOrigin.lon, lat, lon);
      return `${t("mapDistanceFromPreview")}: ~${m} m (~${walkingMinutes(m)} ${t("mapWalkMin")}) · ${bearing.arrow} ${bearing.cardinal}`;
    }
    return t("mapNeedLocation");
  }

  function compactDistanceTag(lat: number, lon: number): string | null {
    if (!activeOrigin) return null;
    const m = distanceMeters(activeOrigin.lat, activeOrigin.lon, lat, lon);
    const b = compassBearing(activeOrigin.lat, activeOrigin.lon, lat, lon);
    return `~${m}m ${b.arrow}`;
  }

  async function copySpotSummary(id: string, title: string, lat: number, lon: number) {
    const text = `${title} @ Beach, Please! (${lat.toFixed(5)}, ${lon.toFixed(5)})`;
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Clipboard unavailable in some headless contexts.
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
  }

  // Coordinates of currently selected marker (used for visual guiding vector + SVG callout)
  const selectedCoords: {
    id: string;
    label: string;
    lat: number;
    lon: number;
  } | null = useMemo(() => {
    if (!selected) return null;
    if (selected.kind === "service") {
      return {
        id: selected.poi.id,
        label: selected.poi.name[lang],
        lat: selected.poi.lat,
        lon: selected.poi.lon,
      };
    }
    if (selected.kind === "edition") {
      return {
        id: selected.place.id,
        label: selected.place.name,
        lat: selected.place.lat,
        lon: selected.place.lon,
      };
    }
    if (selected.kind === "meetup") {
      return {
        id: "meetup",
        label: selected.meetup.label,
        lat: selected.meetup.lat,
        lon: selected.meetup.lon,
      };
    }
    return {
      id: `friend-${selected.friend.user_id}`,
      label: selected.friend.display_name,
      lat: selected.friend.lat,
      lon: selected.friend.lon,
    };
  }, [selected, lang]);

  const guideLine = useMemo(() => {
    if (!activeOrigin || !selectedCoords) return null;
    if (myPoint && !myPoint.insideBounds) return null;
    const [x1, y1] = projectCoords([activeOrigin.lon, activeOrigin.lat]);
    const [x2, y2] = projectCoords([selectedCoords.lon, selectedCoords.lat]);
    const m = distanceMeters(
      activeOrigin.lat,
      activeOrigin.lon,
      selectedCoords.lat,
      selectedCoords.lon,
    );
    if (m < 5) return null;
    const b = compassBearing(
      activeOrigin.lat,
      activeOrigin.lon,
      selectedCoords.lat,
      selectedCoords.lon,
    );
    return {
      x1,
      y1,
      x2,
      y2,
      mx: (x1 + x2) / 2,
      my: (y1 + y2) / 2,
      text: `~${m} m · ${walkingMinutes(m)}m ${b.arrow}`,
    };
  }, [activeOrigin, selectedCoords, myPoint]);

  return (
    <section
      className={`fmap-root ${fullscreen ? "fmap-fullscreen" : ""}`}
      aria-label={t("mapTitle")}
    >
      <div className="fmap-header">
        <div>
          <h2>{t("mapTitle")}</h2>
          <p className="fmap-hint">{t("mapOfflineHint")}</p>
        </div>
      </div>

      {/* Provisional pins warning: this must stay a visible note, not a tiny pill. */}
      <p className="fmap-warning" role="note">
        <span className="fmap-ico" aria-hidden="true">
          <WarningIcon size={14} />
        </span>{" "}
        {t("mapProvisional")}
      </p>

      {/* Quick safety, GPS & meetup actions */}
      <div className="fmap-actions">
        <button
          type="button"
          className="fmap-action water"
          onClick={() => handleNearest("water")}
        >
          <span className="fmap-ico" aria-hidden="true">
            <WaterIcon size={15} />
          </span>
          <span>{t("mapNearestWater")}</span>
        </button>
        <button
          type="button"
          className="fmap-action medical"
          onClick={() => handleNearest("medical")}
        >
          <span className="fmap-ico" aria-hidden="true">
            <MedicalCrossIcon size={14} />
          </span>
          <span>{t("mapNearestMedical")}</span>
        </button>
        <button
          type="button"
          className={`fmap-action ${sharing ? "gps-on" : ""}`}
          aria-pressed={sharing}
          onClick={toggleSharing}
        >
          <span className="fmap-ico" aria-hidden="true">
            <GpsPinIcon size={15} />
          </span>
          <span>{sharing ? t("mapStopGps") : t("mapStartGps")}</span>
        </button>
        <button
          type="button"
          className={`fmap-action ${droppingPin ? "meetup-dropping" : "meetup"}`}
          aria-pressed={droppingPin}
          onClick={() => setDroppingPin((d) => !d)}
        >
          <span className="fmap-ico" aria-hidden="true">
            <MeetupPinIcon size={15} />
          </span>
          <span>{droppingPin ? t("mapCancelMeetup") : t("mapDropMeetup")}</span>
        </button>
        {myPoint && myPoint.insideBounds && myCoords && (
          <button
            type="button"
            className="fmap-action"
            onClick={() => focusOnCoords(myCoords.lon, myCoords.lat, 320, false)}
          >
            <span className="fmap-ico" aria-hidden="true">
              <LocateMeIcon size={16} />
            </span>
            <span>{t("mapCenterMe")}</span>
          </button>
        )}
        {!myCoords ? (
          <button
            type="button"
            className="fmap-action"
            onClick={() => {
              setPreviewInFestival(true);
              focusOnCoords(MAIN_STAGE_PREVIEW.lon, MAIN_STAGE_PREVIEW.lat, 420, false);
            }}
          >
            <span className="fmap-ico" aria-hidden="true">
              <ShellIcon size={15} />
            </span>
            <span>{t("mapDemoMode")}</span>
          </button>
        ) : (
          previewInFestival && (
            <button
              type="button"
              className="fmap-action"
              onClick={() => setPreviewInFestival(false)}
            >
              <span className="fmap-ico" aria-hidden="true">
                <ShellIcon size={15} />
              </span>
              <span>{t("mapExitDemo")}</span>
            </button>
          )
        )}
      </div>

      {droppingPin && (
        <div className="fmap-banner fmap-banner-pin" role="status">
          <span className="fmap-banner-text">
            <span className="fmap-ico" aria-hidden="true">
              <MeetupPinIcon size={15} />
            </span>
            <span>{t("mapDropMeetupHint")}</span>
          </span>
          <button type="button" className="fmap-action" onClick={() => setDroppingPin(false)}>
            <span>{t("mapCancelMeetup")}</span>
          </button>
        </div>
      )}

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
              focusOnCoords(MAIN_STAGE_PREVIEW.lon, MAIN_STAGE_PREVIEW.lat, 420, false);
            }}
          >
            <span className="fmap-ico" aria-hidden="true">
              <ShellIcon size={15} />
            </span>
            <span>{t("mapDemoMode")}</span>
          </button>
        </div>
      )}

      {/* Filter pills + search */}
      <div className="fmap-controls-bar">
        <div className="fmap-toolbar">
          {(
            [
              ["all", null, t("mapFilterAll")],
              ["saved", <StarIcon size={13} filled />, `${t("mapFilterSaved")} (${favorites.length})`],
              ["water", <WaterIcon size={13} />, t("mapFilterWater")],
              ["medical", <MedicalCrossIcon size={13} />, t("mapFilterMedical")],
              ...(showFriends
                ? ([["friends", <CrewIcon size={13} />, t("mapFilterFriends")]] as const)
                : []),
              ["stage", <MusicIcon size={13} />, `${t("mapFilterStages")} (${editionCounts.stage})`],
              [
                "restaurant",
                <FoodIcon size={13} />,
                `${t("mapFilterFood")} (${editionCounts.restaurant})`,
              ],
              [
                "experience",
                <SparkleIcon size={13} />,
                `${t("mapFilterExperiences")} (${editionCounts.experience})`,
              ],
              ["fun", <FerrisIcon size={13} />, `${t("mapFilterFun")} (${editionCounts.fun})`],
            ] as const
          ).map(([key, icon, label]) => (
            <button
              key={key}
              type="button"
              className={`fmap-pill ${filter === key ? "active" : ""}`}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {icon && (
                <span className="fmap-ico" aria-hidden="true">
                  {icon}
                </span>
              )}
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="fmap-search-wrap">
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
          {query && (
            <button
              type="button"
              className="fmap-search-clear"
              aria-label={t("mapClearSearch")}
              onClick={() => setQuery("")}
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Vector Minimap + Retractable Places List */}
      <div className="fmap-layout no-directory">
        <div
          className={`fmap-canvas-wrap ${droppingPin ? "dropping-pin" : ""}`}
          tabIndex={0}
          onKeyDown={onKeyDown}
        >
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
            onClick={onSvgClick}
            onDoubleClick={onSvgDoubleClick}
          >
            {/* Permanent OSM venue geography layer */}
            <g id="osm-base">
              {SEA_POLYGON_PATH && (
                <path d={SEA_POLYGON_PATH} fill="#bfe6f2" stroke="none" />
              )}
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
              {SEA_POLYGON_PATH && (
                <text
                  x={SEA_LABEL.x}
                  y={SEA_LABEL.y}
                  textAnchor="middle"
                  fill="#296e87"
                  fontSize="12"
                  fontWeight="800"
                  letterSpacing="1.6"
                  opacity="0.85"
                  pointerEvents="none"
                >
                  {SEA_LABEL.text}
                </text>
              )}
              {OSM_AREA_LABELS.map((lbl) => (
                <text
                  key={lbl.text}
                  x={lbl.x}
                  y={lbl.y}
                  textAnchor="middle"
                  fill="#4c7056"
                  fontSize="10"
                  fontWeight="800"
                  letterSpacing="1"
                  pointerEvents="none"
                >
                  {lbl.text}
                </text>
              ))}
              {OSM_STREET_LABELS.map((lbl) => (
                <text
                  key={lbl.text}
                  x={lbl.x}
                  y={lbl.y}
                  transform={`rotate(${lbl.angle.toFixed(1)} ${lbl.x.toFixed(1)} ${lbl.y.toFixed(1)})`}
                  textAnchor="middle"
                  fill={lbl.kind === "landmark" ? "#1e4b5b" : "#4b5e54"}
                  fontSize={lbl.kind === "landmark" ? 9.5 : 8}
                  fontWeight="700"
                  stroke="#ffffff"
                  strokeWidth={2.2 * markerScale}
                  paintOrder="stroke"
                  opacity={view.w < 750 || lbl.kind === "landmark" ? 0.92 : 0.65}
                  pointerEvents="none"
                >
                  {lbl.text}
                </text>
              ))}
            </g>

            {/* Visual guiding line from origin to selected target */}
            {guideLine && (
              <g id="guide-line" pointerEvents="none">
                <line
                  x1={guideLine.x1}
                  y1={guideLine.y1}
                  x2={guideLine.x2}
                  y2={guideLine.y2}
                  stroke="#2b1d2e"
                  strokeWidth={2.5 * markerScale}
                  strokeDasharray={`${6 * markerScale} ${5 * markerScale}`}
                  strokeLinecap="round"
                  opacity="0.82"
                />
                <g transform={`translate(${guideLine.mx} ${guideLine.my}) scale(${markerScale})`}>
                  <rect
                    x="-46"
                    y="-11"
                    width="92"
                    height="22"
                    rx="11"
                    fill="#fffaf5"
                    stroke="#2b1d2e"
                    strokeWidth="2"
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontWeight="800"
                    fill="#2b1d2e"
                  >
                    {guideLine.text}
                  </text>
                </g>
              </g>
            )}

            {/* Stage plaza / crowd footprints rendered under buildings */}
            <g id="stage-footprints">
              {visibleEditionPlaces
                .filter((place) => place.category === "stage")
                .map((place) => {
                  const [x, y] = SPREAD_EDITION_POSITIONS.get(place.id) ?? projectCoords([place.lon, place.lat]);
                  const isSelected =
                    selected?.kind === "edition" && selected.place.id === place.id;
                  return (
                    <g key={`fp-${place.id}`} transform={`translate(${x} ${y})`}>
                      <StageFootprint place={place} selected={isSelected} />
                    </g>
                  );
                })}
            </g>

            {/* Edition-specific places layer (72 features from edition-features.geojson) */}
            <g id="edition-places">
              {visibleEditionPlaces.map((place) => {
                const [x, y] = SPREAD_EDITION_POSITIONS.get(place.id) ?? projectCoords([place.lon, place.lat]);
                const isSelected =
                  selected?.kind === "edition" && selected.place.id === place.id;
                const isFav = favSet.has(place.id);
                return (
                  <g key={place.id} transform={`translate(${x} ${y})`}>
                    <EditionBuilding
                      place={place}
                      selected={isSelected}
                      favorite={isFav}
                      scale={buildingScale}
                      onSelect={() => setSelected({ kind: "edition", place })}
                    />
                  </g>
                );
              })}
            </g>

            {/* Provisional water & medical service stations */}
            <g id="service-pois">
              {visibleServices.map((poi) => {
                const [x, y] = projectCoords([poi.lon, poi.lat]);
                const isSelected = selected?.kind === "service" && selected.poi.id === poi.id;
                const isFav = favSet.has(poi.id);
                return (
                  <g key={poi.id} transform={`translate(${x} ${y})`}>
                    <ServiceBuilding
                      poi={poi}
                      label={poi.name[lang]}
                      selected={isSelected}
                      favorite={isFav}
                      scale={buildingScale}
                      onSelect={() => setSelected({ kind: "service", poi })}
                    />
                  </g>
                );
              })}
            </g>

            {/* Crew / Personal Meetup Pin */}
            {activeMeetup && (
              <g
                transform={`translate(${projectCoords([activeMeetup.lon, activeMeetup.lat]).join(" ")})`}
              >
                <MeetupBeacon
                  meetup={activeMeetup}
                  selected={selected?.kind === "meetup"}
                  scale={beaconScale}
                  onSelect={() => setSelected({ kind: "meetup", meetup: activeMeetup })}
                />
              </g>
            )}

            {/* Crew friends layer — rendered ABOVE buildings so friends pop from a mile away */}
            {showFriendMarkers && (
              <g id="crew-friends">
                {visibleFriends.map((friend) => {
                  const [x, y] = projectCoords([friend.lon, friend.lat]);
                  const color = friendColor(friend.user_id);
                  const stale = isStale(friend.updated_at);
                  const isSelected =
                    selected?.kind === "friend" && selected.friend.user_id === friend.user_id;
                  return (
                    <g key={friend.user_id} transform={`translate(${x} ${y})`}>
                      <FriendBeacon
                        friend={friend}
                        initialsText={initials(friend.display_name || friend.username)}
                        color={color}
                        stale={stale}
                        staleLabel={t("mapLastSeenShort")}
                        selected={isSelected}
                        scale={beaconScale}
                        onSelect={() => setSelected({ kind: "friend", friend })}
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {filter === "all" && !query.trim() && (
              <g
                id="claude-was-here"
                transform={`translate(${projectCoords(CLAUDE_SPOT).join(" ")})`}
              >
                <ClaudeBeacon label={t("mapClaudeHere")} scale={beaconScale} />
              </g>
            )}

            {/* Own live position + GPS accuracy ring */}
            {myPoint && (myPoint.insideBounds || previewInFestival) && (
              <g transform={`translate(${myPoint.x} ${myPoint.y})`}>
                <YouBeacon
                  label={t("you").toUpperCase()}
                  accuracyRadius={
                    !myCoords?.isPreview && gpsLocation?.accuracy
                      ? gpsLocation.accuracy / METERS_PER_SVG_UNIT
                      : null
                  }
                  beaconScale={beaconScale}
                />
              </g>
            )}

            {/* Floating callout for selected building/service */}
            {selectedCoords &&
              (selected?.kind === "edition" || selected?.kind === "service") && (() => {
                const [cx, cy] =
                  selected.kind === "edition"
                    ? (SPREAD_EDITION_POSITIONS.get(selected.place.id) ??
                        projectCoords([selectedCoords.lon, selectedCoords.lat]))
                    : projectCoords([selectedCoords.lon, selectedCoords.lat]);
                const calloutScale =
                  selected.kind === "edition" && selected.place.category === "stage"
                    ? buildingScale * (selected.place.legendNumber === 1 ? 1.6 : selected.place.legendNumber <= 3 ? 1.4 : 1.18)
                    : buildingScale;
                return (
                  <g
                    transform={`translate(${cx} ${cy}) scale(${calloutScale})`}
                    pointerEvents="none"
                  >
                    <text
                      y="-39"
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="900"
                      fill="#2b1d2e"
                      stroke="#fffaf5"
                      strokeWidth="4.2"
                      paintOrder="stroke"
                    >
                      {selectedCoords.label}
                    </text>
                  </g>
                );
              })()}
          </svg>

          <div className="fmap-north" aria-hidden="true">
            <NorthArrowIcon size={13} />
            <span>N</span>
          </div>

          <div className="fmap-zoom-controls">
            <button
              type="button"
              aria-label={t("mapZoomIn")}
              disabled={view.w <= MIN_VIEW_W + 1}
              onClick={() => zoomBy(0.75)}
            >
              <ZoomInIcon size={18} />
            </button>
            <button
              type="button"
              aria-label={t("mapZoomOut")}
              disabled={view.w >= MAX_VIEW_W - 1}
              onClick={() => zoomBy(1.33)}
            >
              <ZoomOutIcon size={18} />
            </button>
            <button
              type="button"
              aria-label={t("mapResetView")}
              onClick={() => setView(DEFAULT_VIEW)}
            >
              <ResetViewIcon size={17} />
            </button>
            <button
              type="button"
              className="fmap-locate-btn"
              aria-label={t("mapCenterMe")}
              disabled={!myCoords || !myPoint?.insideBounds}
              onClick={() => {
                if (!myCoords) return;
                focusOnCoords(myCoords.lon, myCoords.lat, 260, false);
              }}
            >
              <LocateMeIcon size={18} />
            </button>
            <button
              type="button"
              className={fullscreen ? "active-ink" : ""}
              aria-label={fullscreen ? t("mapExitFullscreen") : t("mapFullscreen")}
              aria-pressed={fullscreen}
              onClick={() => setFullscreen((f) => !f)}
            >
              <FullscreenIcon size={17} exit={fullscreen} />
            </button>
          </div>

          <div className="fmap-bottom-hud">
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

            <div className="fmap-scale-bar" aria-label={`${scaleBar.meters} m`}>
              <span className="fmap-scale-line" style={{ width: `${clamp(scaleBar.widthPct * 2.2, 36, 110)}px` }} />
              <span>{scaleBar.meters} m</span>
            </div>
          </div>

          {/* Floating inspector card anchored inside the map canvas */}
          {selected && (
            <div className="fmap-card fmap-card-floating" role="region" aria-live="polite">
              <div className="fmap-card-body">
                {selected.kind === "service" ? (
                  <>
                    <span className={`fmap-card-badge ${selected.poi.category}`}>
                      {selected.poi.category === "water"
                        ? t("mapCategoryWater")
                        : t("mapCategoryMedical")}
                    </span>
                    <h3>{selected.poi.name[lang]}</h3>
                    <p>{selected.poi.description[lang]}</p>
                    <p className="fmap-card-note">{t("mapProvisionalShort")}</p>
                    <p className="fmap-card-meta">
                      {distanceNote(selected.poi.lat, selected.poi.lon)}
                    </p>
                    <div className="fmap-card-actions">
                      <button
                        type="button"
                        className={`fmap-mini-btn ${favSet.has(selected.poi.id) ? "saved" : ""}`}
                        onClick={() => toggleFavorite(selected.poi.id)}
                      >
                        <span className="fmap-ico" aria-hidden="true">
                          <StarIcon size={14} filled={favSet.has(selected.poi.id)} />
                        </span>
                        <span>
                          {favSet.has(selected.poi.id) ? t("mapSavedSpot") : t("mapSaveSpot")}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="fmap-mini-btn meetup"
                        onClick={() => {
                          const pin = {
                            label: selected.poi.name[lang],
                            lat: selected.poi.lat,
                            lon: selected.poi.lon,
                          };
                          void saveMeetupPin(pin);
                        }}
                      >
                        <span className="fmap-ico" aria-hidden="true">
                          <MeetupPinIcon size={14} />
                        </span>
                        <span>{t("mapSetMeetupHere")}</span>
                      </button>
                      <button
                        type="button"
                        className="fmap-mini-btn"
                        onClick={() =>
                          void copySpotSummary(
                            selected.poi.id,
                            selected.poi.name[lang],
                            selected.poi.lat,
                            selected.poi.lon,
                          )
                        }
                      >
                        <span className="fmap-ico" aria-hidden="true">
                          {copiedId === selected.poi.id ? (
                            <CheckIcon size={14} />
                          ) : (
                            <ShareIcon size={14} />
                          )}
                        </span>
                        <span>
                          {copiedId === selected.poi.id ? t("mapCopiedSpot") : t("mapShareSpot")}
                        </span>
                      </button>
                    </div>
                  </>
                ) : selected.kind === "edition" ? (
                  <>
                    <span className={`fmap-card-badge ${selected.place.category}`}>
                      {editionCategoryLabel(selected.place.category)} · #{selected.place.legendNumber}
                    </span>
                    <h3>{selected.place.name}</h3>
                    <p>{t("mapApproxNotice")}</p>
                    <p className="fmap-card-meta">
                      {distanceNote(selected.place.lat, selected.place.lon)}
                    </p>
                    <div className="fmap-card-actions">
                      <button
                        type="button"
                        className={`fmap-mini-btn ${favSet.has(selected.place.id) ? "saved" : ""}`}
                        onClick={() => toggleFavorite(selected.place.id)}
                      >
                        <span className="fmap-ico" aria-hidden="true">
                          <StarIcon size={14} filled={favSet.has(selected.place.id)} />
                        </span>
                        <span>
                          {favSet.has(selected.place.id) ? t("mapSavedSpot") : t("mapSaveSpot")}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="fmap-mini-btn meetup"
                        onClick={() => {
                          const pin = {
                            label: selected.place.name,
                            lat: selected.place.lat,
                            lon: selected.place.lon,
                          };
                          void saveMeetupPin(pin);
                        }}
                      >
                        <span className="fmap-ico" aria-hidden="true">
                          <MeetupPinIcon size={14} />
                        </span>
                        <span>{t("mapSetMeetupHere")}</span>
                      </button>
                      <button
                        type="button"
                        className="fmap-mini-btn"
                        onClick={() =>
                          void copySpotSummary(
                            selected.place.id,
                            selected.place.name,
                            selected.place.lat,
                            selected.place.lon,
                          )
                        }
                      >
                        <span className="fmap-ico" aria-hidden="true">
                          {copiedId === selected.place.id ? (
                            <CheckIcon size={14} />
                          ) : (
                            <ShareIcon size={14} />
                          )}
                        </span>
                        <span>
                          {copiedId === selected.place.id ? t("mapCopiedSpot") : t("mapShareSpot")}
                        </span>
                      </button>
                    </div>
                  </>
                ) : selected.kind === "meetup" ? (
                  <>
                    <span className="fmap-card-badge meetup">
                      <MeetupPinIcon size={12} /> {t("mapMeetupTitle")}
                    </span>
                    <h3>{selected.meetup.label}</h3>
                    <p className="fmap-card-note">
                      {t("mapMeetupBy")} {selected.meetup.set_by_name} ·{" "}
                      {shiftToFestival(selected.meetup.updated_at).toLocaleTimeString()}
                    </p>
                    <p className="fmap-card-meta">
                      {distanceNote(selected.meetup.lat, selected.meetup.lon)}
                    </p>
                    <form
                      className="fmap-meetup-note-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const updated = {
                          label: selected.meetup.label,
                          note: meetupNoteDraft.trim(),
                          lat: selected.meetup.lat,
                          lon: selected.meetup.lon,
                        };
                        void saveMeetupPin(updated);
                        setSelected({
                          kind: "meetup",
                          meetup: { ...selected.meetup, note: updated.note },
                        });
                      }}
                    >
                      <input
                        type="text"
                        value={meetupNoteDraft}
                        maxLength={160}
                        placeholder={t("mapMeetupNotePlaceholder")}
                        aria-label={t("mapMeetupNotePlaceholder")}
                        onChange={(e) => setMeetupNoteDraft(e.currentTarget.value)}
                      />
                      <button type="submit" className="fmap-mini-btn">
                        {t("mapMeetupSaveNote")}
                      </button>
                    </form>
                    <div className="fmap-card-actions">
                      <button
                        type="button"
                        className="fmap-mini-btn danger"
                        onClick={() => void removeMeetupPin()}
                      >
                        <span className="fmap-ico" aria-hidden="true">
                          <TrashIcon size={14} />
                        </span>
                        <span>{t("mapClearMeetup")}</span>
                      </button>
                      <button
                        type="button"
                        className="fmap-mini-btn"
                        onClick={() =>
                          void copySpotSummary(
                            "meetup",
                            selected.meetup.label,
                            selected.meetup.lat,
                            selected.meetup.lon,
                          )
                        }
                      >
                        <span className="fmap-ico" aria-hidden="true">
                          {copiedId === "meetup" ? (
                            <CheckIcon size={14} />
                          ) : (
                            <ShareIcon size={14} />
                          )}
                        </span>
                        <span>
                          {copiedId === "meetup" ? t("mapCopiedSpot") : t("mapShareSpot")}
                        </span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="fmap-card-badge friend">{t("mapCategoryFriend")}</span>
                    <h3>{selected.friend.display_name}</h3>
                    <p>@{selected.friend.username}</p>
                    <p className="fmap-card-meta">
                      {distanceNote(selected.friend.lat, selected.friend.lon)} ·{" "}
                      {isStale(selected.friend.updated_at) ? t("mapLastSeen") : t("mapUpdated")}:{" "}
                      {shiftToFestival(selected.friend.updated_at).toLocaleTimeString()}
                      {isStale(selected.friend.updated_at) && ` (${t("mapStaleHint")})`}
                    </p>
                  </>
                )}
              </div>
              <button
                type="button"
                className="fmap-card-close"
                aria-label={t("mapClose")}
                onClick={() => setSelected(null)}
              >
                <CloseIcon size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Retractable places drawer (collapsed by default) */}
        <section className="fmap-drawer" aria-label={t("mapPlacesCount")}>
          <button
            type="button"
            className="fmap-drawer-toggle"
            aria-expanded={directoryOpen}
            onClick={() => setDirectoryOpen((o) => !o)}
          >
            <span>
              {listCount} {t("mapPlacesCount").toUpperCase()}
            </span>
            <ChevronIcon size={16} open={directoryOpen} />
          </button>

          {directoryOpen && (
            <div className="fmap-drawer-body">
              <div className="fmap-directory-head">
                <div className="fmap-sort-pills">
                  <button
                    type="button"
                    className={sortMode === "plan" ? "active" : ""}
                    onClick={() => setSortMode("plan")}
                  >
                    {t("mapSortPlan")}
                  </button>
                  <button
                    type="button"
                    className={sortMode === "closest" ? "active" : ""}
                    disabled={!activeOrigin}
                    onClick={() => setSortMode("closest")}
                  >
                    {t("mapSortClosest")}
                  </button>
                </div>
              </div>
              <div className="fmap-directory-list">
                {listCount === 0 && <p className="fmap-empty">{t("mapNoMatches")}</p>}
                {visibleServices.map((poi) => {
                  const distTag = compactDistanceTag(poi.lat, poi.lon);
                  return (
                    <button
                      key={poi.id}
                      type="button"
                      className={`fmap-dir-row ${
                        selected?.kind === "service" && selected.poi.id === poi.id ? "selected" : ""
                      }`}
                      onClick={() => {
                        setSelected({ kind: "service", poi });
                        focusOnCoords(poi.lon, poi.lat, NEAREST_ZOOM_W, true);
                      }}
                    >
                      <span
                        className="fmap-dir-badge"
                        style={{
                          background: poi.category === "medical" ? "#dc2626" : "#0284c7",
                          color: "#fff",
                        }}
                      >
                        {poi.category === "medical" ? (
                          <MedicalCrossIcon size={14} />
                        ) : (
                          <WaterIcon size={14} />
                        )}
                      </span>
                      <span className="fmap-dir-text">
                        <strong>
                          {favSet.has(poi.id) && (
                            <span className="fmap-ico" aria-hidden="true">
                              <StarIcon size={12} filled />
                            </span>
                          )}
                          <span>{poi.name[lang]}</span>
                        </strong>
                        <small>
                          {poi.category === "medical"
                            ? t("mapCategoryMedical")
                            : t("mapCategoryWater")}
                          {distTag ? ` · ${distTag}` : ""}
                        </small>
                      </span>
                    </button>
                  );
                })}
                {visibleEditionPlaces.map((place) => {
                  const distTag = compactDistanceTag(place.lat, place.lon);
                  return (
                    <button
                      key={place.id}
                      type="button"
                      className={`fmap-dir-row ${
                        selected?.kind === "edition" && selected.place.id === place.id ? "selected" : ""
                      }`}
                      onClick={() => {
                        setSelected({ kind: "edition", place });
                        focusOnCoords(place.lon, place.lat, 280, true);
                      }}
                    >
                      <span
                        className="fmap-dir-badge"
                        style={{ background: EDITION_COLORS[place.category], color: "#17382e" }}
                      >
                        {place.legendNumber}
                      </span>
                      <span className="fmap-dir-text">
                        <strong>
                          {favSet.has(place.id) && (
                            <span className="fmap-ico" aria-hidden="true">
                              <StarIcon size={12} filled />
                            </span>
                          )}
                          <span>{place.name}</span>
                        </strong>
                        <small>
                          {editionCategoryLabel(place.category)}
                          {distTag ? ` · ${distTag}` : ""}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Crew meetup / spread controls on row 1, friends list underneath on row 2 */}
      {(showFriends || activeMeetup) && (
        <div className="fmap-crew-section">
          {(activeMeetup ||
            (showFriends && (crewSpreadMeters !== null || visibleFriends.length > 0))) && (
            <div className="fmap-crew-meta-row">
              {activeMeetup && (
                <button
                  type="button"
                  className="fmap-friend-chip meetup"
                  onClick={() => {
                    setSelected({ kind: "meetup", meetup: activeMeetup });
                    focusOnCoords(activeMeetup.lon, activeMeetup.lat, 320, true);
                  }}
                >
                  <span className="fmap-friend-dot meetup-dot">
                    <MeetupPinIcon size={12} />
                  </span>
                  <span>{activeMeetup.label}</span>
                </button>
              )}
              {showFriends && crewSpreadMeters !== null && (
                <span className={`fmap-spread-pill ${crewSpreadMeters > CREW_APART_METERS ? "far" : "near"}`}>
                  {(crewSpreadMeters > CREW_APART_METERS ? t("mapCrewSpread") : t("mapCrewTogether")).replace(
                    "{m}",
                    String(crewSpreadMeters),
                  )}
                </span>
              )}
              {showFriends && (visibleFriends.length > 0 || activeMeetup) && (
                <button type="button" className="fmap-action fmap-fit-btn" onClick={handleFitCrew}>
                  <span className="fmap-ico" aria-hidden="true">
                    <CompassFitIcon size={15} />
                  </span>
                  <span>{t("mapFitCrew")}</span>
                </button>
              )}
            </div>
          )}

          {showFriends && (
            <div className="fmap-friends-strip">
              {visibleFriends.length === 0 ? (
                <span className="fmap-hint">{t("mapNoFriendsLoc")}</span>
              ) : (
                visibleFriends.map((friend) => {
                  const stale = isStale(friend.updated_at);
                  return (
                    <button
                      key={friend.user_id}
                      type="button"
                      className={`fmap-friend-chip${stale ? " stale" : ""}`}
                      onClick={() => {
                        setSelected({ kind: "friend", friend });
                        focusOnCoords(friend.lon, friend.lat, 320, true);
                      }}
                    >
                      <span
                        className="fmap-friend-dot"
                        style={{ background: friendColor(friend.user_id) }}
                      >
                        {initials(friend.display_name || friend.username)}
                      </span>
                      {friend.display_name}
                      {stale && <span className="fmap-friend-stale">· {t("mapLastSeenShort")}</span>}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      <footer className="fmap-attribution">{t("mapOsmAttribution")}</footer>
    </section>
  );
}
