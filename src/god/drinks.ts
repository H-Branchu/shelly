import { STORAGE_PREFIX } from "../api";

/**
 * The drinks the server has on record for this user (festival ms). Energy and
 * alcohol effects are worked out from these, so when the operator deletes a
 * purchase the buff, buzz or crash goes with it. Until the first answer
 * arrives (or with no signal) the phone keeps using its own timers.
 */
const KEY = `${STORAGE_PREFIX}godDrinks`;

export type GodDrinks = { energyAtMs: number | null; alcoholAtMs: number[] };

function read(): GodDrinks | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || typeof raw !== "object") return null;
    const d = raw as Partial<GodDrinks>;
    return {
      energyAtMs: typeof d.energyAtMs === "number" ? d.energyAtMs : null,
      alcoholAtMs: Array.isArray(d.alcoholAtMs) ? d.alcoholAtMs.filter((n) => typeof n === "number") : [],
    };
  } catch {
    return null;
  }
}

let drinks: GodDrinks | null = read();
const listeners = new Set<() => void>();

export function getDrinks(): GodDrinks | null {
  return drinks;
}

export function setDrinks(next: GodDrinks | null): void {
  if (JSON.stringify(next) === JSON.stringify(drinks)) return;
  drinks = next;
  try {
    if (next === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full/blocked: it still applies from memory.
  }
  listeners.forEach((l) => l());
}

export function subscribeDrinks(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

type DrinkTarget = {
  energyDrinkAtMs: number | null;
  alcoholDrinkAtMs: number | null;
  alcoholDrinksAtMs: number[];
};

/**
 * The server's record on top of the phone's own timers: the latest energy drink
 * of the two, and every alcohol time either knows about.
 */
export function applyDrinks<T extends DrinkTarget>(vitals: T, d: GodDrinks | null): T {
  if (d === null) return vitals;
  const energy = [vitals.energyDrinkAtMs, d.energyAtMs].filter((n): n is number => n !== null);
  const alcohol = [...new Set([...vitals.alcoholDrinksAtMs, ...d.alcoholAtMs])].sort((a, b) => a - b);
  return {
    ...vitals,
    energyDrinkAtMs: energy.length > 0 ? Math.max(...energy) : null,
    alcoholDrinkAtMs: alcohol.length > 0 ? alcohol[alcohol.length - 1] : null,
    alcoholDrinksAtMs: alcohol,
  };
}
