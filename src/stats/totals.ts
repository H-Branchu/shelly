import type { StatsRow } from "../api";

/** Steps and water summed over the rows the table shows (opted-in crewmates only). */
export function crewStatsTotals(rows: ReadonlyArray<Pick<StatsRow, "steps" | "water_ml">>): {
  steps: number;
  water_ml: number;
} {
  return rows.reduce(
    (acc, row) => ({ steps: acc.steps + row.steps, water_ml: acc.water_ml + row.water_ml }),
    { steps: 0, water_ml: 0 },
  );
}
