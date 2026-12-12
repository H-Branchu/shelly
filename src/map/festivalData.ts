export type PoiCategory = "water" | "medical" | "stage" | "facility";

export type LocalizedText = {
  en: string;
  ro: string;
};

export type FestivalPoi = {
  id: string;
  category: PoiCategory;
  name: LocalizedText;
  description: LocalizedText;
  lat: number;
  lon: number;
};

/**
 * Geographic bounds for the Beach, Please! (Costinesti) festival grounds
 * mapped onto a 1000 x 720 SVG coordinate space.
 * Built to work 100% offline with zero external map tile requests.
 */
export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 720;

export const FESTIVAL_BOUNDS = {
  minLat: 43.9515,
  maxLat: 43.9575,
  minLon: 28.6320,
  maxLon: 28.6400,
} as const;

export const MAIN_STAGE_PREVIEW = {
  lat: 43.9548,
  lon: 28.6347,
} as const;

export const FESTIVAL_POIS: FestivalPoi[] = [
  // --- Water stations (statiile de apa) ---
  {
    id: "water-main",
    category: "water",
    name: { en: "Main Stage Water Bar", ro: "Stație Apă Main Stage" },
    description: {
      en: "Free refill taps + chilled water bottles near Main Stage left exit.",
      ro: "Reîncărcare gratuită + sticle reci lângă ieșirea stângă Main Stage.",
    },
    lat: 43.9544,
    lon: 28.6350,
  },
  {
    id: "water-beach",
    category: "water",
    name: { en: "Beachfront Refill Point", ro: "Stație Apă Plajă" },
    description: {
      en: "Hydration bar right on the boardwalk by the Chill Zone.",
      ro: "Punct de hidratare pe faleză, lângă zona Chill.",
    },
    lat: 43.9529,
    lon: 28.6378,
  },
  {
    id: "water-food",
    category: "water",
    name: { en: "Food Court Water Station", ro: "Stație Apă Food Court" },
    description: {
      en: "Shaded water dispensers next to the central food court tables.",
      ro: "Dozatoare de apă la umbră, lângă mesele din Food Court.",
    },
    lat: 43.9554,
    lon: 28.6368,
  },
  {
    id: "water-essence",
    category: "water",
    name: { en: "Essence Stage Hydration", ro: "Stație Apă Essence" },
    description: {
      en: "Quick misting fans & free water refill point.",
      ro: "Ventilatoare cu apă și reîncărcare gratuită.",
    },
    lat: 43.9562,
    lon: 28.6342,
  },
  {
    id: "water-entrance",
    category: "water",
    name: { en: "Entrance Water Tent", ro: "Stație Apă Intrare" },
    description: {
      en: "First hydration stop right after wristband check.",
      ro: "Primul punct de apă imediat după scanarea brățării.",
    },
    lat: 43.9565,
    lon: 28.6382,
  },

  // --- Medical staff / First Aid ---
  {
    id: "medical-central",
    category: "medical",
    name: { en: "Central Medical Tent", ro: "Cort Medical Central" },
    description: {
      en: "24/7 doctors, paramedics, electrolytes, shade beds & ice packs.",
      ro: "Medici 24/7, paramedici, electroliți, paturi la umbră și gheață.",
    },
    lat: 43.9547,
    lon: 28.6362,
  },
  {
    id: "medical-beach",
    category: "medical",
    name: { en: "Beach First Aid Post", ro: "Punct Prim Ajutor Plajă" },
    description: {
      en: "Lifeguards & heatstroke/sunburn medical staff by the shoreline.",
      ro: "Salvamari și echipaj medical pentru insolație și arsuri solare.",
    },
    lat: 43.9524,
    lon: 28.6364,
  },
  {
    id: "medical-north",
    category: "medical",
    name: { en: "North Gate Medical & Ambulance", ro: "Medical & Ambulanță Poarta Nord" },
    description: {
      en: "Emergency ambulance bay & triage near Main Entrance.",
      ro: "Punct de triaj și ambulanță de urgență lângă Intrarea Principală.",
    },
    lat: 43.9567,
    lon: 28.6369,
  },

  // --- Stages ---
  {
    id: "stage-main",
    category: "stage",
    name: { en: "Main Stage", ro: "Main Stage" },
    description: {
      en: "Headliners & late-night sets. High sun exposure before 19:00.",
      ro: "Headlineri și show-uri de noapte. Soare puternic înainte de 19:00.",
    },
    lat: 43.9549,
    lon: 28.6335,
  },
  {
    id: "stage-essence",
    category: "stage",
    name: { en: "Essence Stage", ro: "Essence Stage" },
    description: {
      en: "Trap, hip-hop & live showcases on the north-west lawn.",
      ro: "Trap, hip-hop și live-uri în zona de nord-vest.",
    },
    lat: 43.9565,
    lon: 28.6334,
  },
  {
    id: "stage-tram",
    category: "stage",
    name: { en: "Tram Stage", ro: "Scena Tram" },
    description: {
      en: "Sunset DJ sets near the beach promenade.",
      ro: "Seturi DJ la apus, aproape de promenada plajei.",
    },
    lat: 43.9532,
    lon: 28.6352,
  },

  // --- Key festival zones ---
  {
    id: "zone-food",
    category: "facility",
    name: { en: "Food Court & Wristband Top-Up", ro: "Food Court & Top-Up Brățări" },
    description: {
      en: "Food trucks, shaded seating & cashless wristband top-up desks.",
      ro: "Food truck-uri, mese la umbră și puncte de încărcare brățări.",
    },
    lat: 43.9556,
    lon: 28.6376,
  },
  {
    id: "zone-shade",
    category: "facility",
    name: { en: "Shelly Shade & Chill Zone", ro: "Zona Umbră & Chill" },
    description: {
      en: "Covered hammocks, sunscreen dispensers & phone charging.",
      ro: "Hamace la umbră, cremă SPF și stații de încărcare telefon.",
    },
    lat: 43.9533,
    lon: 28.6373,
  },
  {
    id: "zone-entrance",
    category: "facility",
    name: { en: "Main Entrance & Info", ro: "Intrare Principală & Info" },
    description: {
      en: "Festival gates, lost & found, and info point.",
      ro: "Porțile festivalului, obiecte pierdute și punct info.",
    },
    lat: 43.9569,
    lon: 28.6388,
  },
];

export type MapPoint = {
  x: number;
  y: number;
  insideBounds: boolean;
};

/** Project GPS (lat, lon) onto the 1000x720 festival SVG canvas. */
export function gpsToMapPoint(lat: number, lon: number): MapPoint {
  const { minLat, maxLat, minLon, maxLon } = FESTIVAL_BOUNDS;
  const insideBounds =
    lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon;

  const normX = (lon - minLon) / (maxLon - minLon);
  const normY = (maxLat - lat) / (maxLat - minLat);

  const clampedX = Math.max(0.03, Math.min(0.97, normX));
  const clampedY = Math.max(0.04, Math.min(0.96, normY));

  return {
    x: Math.round(clampedX * MAP_WIDTH),
    y: Math.round(clampedY * MAP_HEIGHT),
    insideBounds,
  };
}

/** Haversine distance in meters between two GPS coordinates. */
export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/** Find the closest festival POI matching a category (e.g. "water" or "medical"). */
export function findNearestPoi(
  lat: number,
  lon: number,
  category: PoiCategory,
): { poi: FestivalPoi; meters: number } | null {
  let best: { poi: FestivalPoi; meters: number } | null = null;
  for (const poi of FESTIVAL_POIS) {
    if (poi.category !== category) continue;
    const meters = distanceMeters(lat, lon, poi.lat, poi.lon);
    if (!best || meters < best.meters) {
      best = { poi, meters };
    }
  }
  return best;
}

/** Approximate festival crowd walk time (~75 m/min). */
export function walkingMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / 75));
}
