import editionRaw from "./data/edition-features.geojson" with { type: "json" };

/**
 * Edition-specific festival places extracted from the Beach, Please!
 * illustrated plan (72 point features). Kept separate from `venueBase.ts`
 * (permanent OSM geography) so future festival editions swap cleanly.
 */

export type EditionCategory = "stage" | "restaurant" | "experience" | "fun";

export type EditionPlace = {
  id: string;
  category: EditionCategory;
  name: string;
  legendNumber: number;
  lon: number;
  lat: number;
  locationStatus: string;
  notes: string;
};

const VALID_CATEGORIES = new Set<EditionCategory>([
  "stage",
  "restaurant",
  "experience",
  "fun",
]);

export const EDITION_PLACES: EditionPlace[] = editionRaw.features.flatMap((f, idx) => {
  if (f.geometry.type !== "Point") return [];
  const category = String(f.properties.category ?? "") as EditionCategory;
  if (!VALID_CATEGORIES.has(category)) return [];
  const [lon, lat] = f.geometry.coordinates as [number, number];
  return [
    {
      id: String(f.id ?? `edition-${idx}`),
      category,
      name: String(f.properties.name ?? "Unknown"),
      legendNumber: Number(f.properties.legend_number ?? idx + 1),
      lon,
      lat,
      locationStatus: String(f.properties.location_status ?? "approximate-unverified"),
      notes: String(f.properties.notes ?? ""),
    },
  ];
});
