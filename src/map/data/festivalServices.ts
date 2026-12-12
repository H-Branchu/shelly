export type ServiceCategory = "water" | "medical";

export type LocalizedText = {
  en: string;
  ro: string;
};

export type ServicePoi = {
  id: string;
  category: ServiceCategory;
  name: LocalizedText;
  description: LocalizedText;
  lat: number;
  lon: number;
};

/**
 * Provisional hydration & medical staff stations placed inside the real
 * Costinești / Nibiru festival area (bbox 28.6367..28.6515, 43.9600..43.9700).
 * Kept separate from permanent OSM geography (`venueBase.ts`) and edition
 * attractions (`editionPlaces.ts`) until confirmed by the organizer.
 */
export const SERVICE_POIS: ServicePoi[] = [
  // --- Water stations (statiile de apa) ---
  {
    id: "water-main",
    category: "water",
    name: { en: "Main Stage Water Bar", ro: "Stație Apă Main Stage" },
    description: {
      en: "Free refill taps + chilled water bottles near Main Stage.",
      ro: "Reîncărcare gratuită + sticle reci lângă Main Stage.",
    },
    lat: 43.9634,
    lon: 28.6414,
  },
  {
    id: "water-essence",
    category: "water",
    name: { en: "Essence Hydration Point", ro: "Stație Apă Essence" },
    description: {
      en: "Misting fans & free water refill station near Essence Stage.",
      ro: "Ventilatoare cu apă și reîncărcare gratuită lângă Essence Stage.",
    },
    lat: 43.9640,
    lon: 28.6442,
  },
  {
    id: "water-food",
    category: "water",
    name: { en: "Central Food Court Water", ro: "Stație Apă Food Court" },
    description: {
      en: "Shaded water dispensers by the central dining tables.",
      ro: "Dozatoare de apă la umbră lângă mesele din Food Court.",
    },
    lat: 43.9647,
    lon: 28.6435,
  },
  {
    id: "water-tram",
    category: "water",
    name: { en: "Tram Stage Water Refill", ro: "Stație Apă Scena Tram" },
    description: {
      en: "Hydration bar near Tram Stage and the eastern boardwalk.",
      ro: "Punct de hidratare lângă Scena Tram și promenada de est.",
    },
    lat: 43.9643,
    lon: 28.6462,
  },
  {
    id: "water-camping",
    category: "water",
    name: { en: "Camping & Gate Water Tent", ro: "Stație Apă Camping & Intrare" },
    description: {
      en: "24/7 water point along the camping & entrance walkway.",
      ro: "Punct de apă non-stop pe aleea dintre camping și intrare.",
    },
    lat: 43.9665,
    lon: 28.6446,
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
    lat: 43.9642,
    lon: 28.6428,
  },
  {
    id: "medical-beach",
    category: "medical",
    name: { en: "Shoreline First Aid Post", ro: "Punct Prim Ajutor Plajă" },
    description: {
      en: "Lifeguards & heatstroke/sunburn medical staff near Tram Stage.",
      ro: "Salvamari și echipaj medical pentru insolație lângă Scena Tram.",
    },
    lat: 43.9636,
    lon: 28.6468,
  },
  {
    id: "medical-north",
    category: "medical",
    name: { en: "North Gate Medical & Ambulance", ro: "Medical & Ambulanță Poarta Nord" },
    description: {
      en: "Emergency ambulance bay & triage near Camping / Str. Henri Coandă.",
      ro: "Punct de triaj și ambulanță lângă Camping / Str. Henri Coandă.",
    },
    lat: 43.9668,
    lon: 28.6432,
  },
];
