import type { StatsRow } from "../api";

type Countable = Pick<
  StatsRow,
  "steps" | "water_ml" | "energy_drinks" | "alcoholic_drinks" | "alcohol_units" | "food_items"
>;

/** Everything summed over the rows the table shows (opted-in crewmates only). */
export function crewStatsTotals(rows: ReadonlyArray<Partial<Countable>>): Countable {
  const sum = (pick: (r: Partial<Countable>) => number | undefined) =>
    rows.reduce((acc, r) => acc + (pick(r) ?? 0), 0);
  return {
    steps: sum((r) => r.steps),
    water_ml: sum((r) => r.water_ml),
    energy_drinks: sum((r) => r.energy_drinks),
    alcoholic_drinks: sum((r) => r.alcoholic_drinks),
    alcohol_units: Math.round(sum((r) => r.alcohol_units) * 10) / 10,
    food_items: sum((r) => r.food_items),
  };
}
