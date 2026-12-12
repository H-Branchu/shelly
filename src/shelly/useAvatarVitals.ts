import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { STORAGE_PREFIX } from "../api";
import { festivalNow } from "../clock";
import { useClockOffset } from "../god/useClock";
import { applyPins } from "../god/pins";
import { registerPurchaseHandlers } from "../god/purchases";
import { applyDrinks } from "../god/drinks";
import { useDrinks, usePins } from "../god/usePins";
import { liveServerEvaluation, mergeSharedVitals, toVitalsReport } from "../crew/crewAvatar";
import { useCrewAvatar } from "../crew/useCrewAvatar";
import {
  ALCOHOL_WINDOW_MS,
  evaluateAvatarState,
  recentDrinks,
  SURVIVAL_THRESHOLD,
  TOO_DRUNK_DRINKS,
  type FestivalVitalsInput,
} from "./avatarEngine";
import { getSleepSignal, sleepHoursAt, subscribeSleepSignal } from "./sleepSignal";
import { actionDurationMs, transitionAction } from "./transitions";
import type { ShellyActionAnimation } from "./types";

const VITALS_KEY = `${STORAGE_PREFIX}avatarVitals`;

type StoredVitals = Omit<FestivalVitalsInput, "nowMs" | "alcoholDrinksRecent" | "sleepHours"> & {
  simOffsetMs: number;
  /** When each recent alcohol was bought (festival ms), to spot one too many. */
  alcoholDrinksAtMs: number[];
};

/**
 * A stage change the stats caused plays its animation, unless a tap just played
 * one (the tap already showed it) or the same one played a moment ago (the
 * crew's answer catching up with this phone's own tap).
 */
const TAP_GRACE_MS = 2_500;
const SAME_ACTION_GRACE_MS = 2 * 60_000;

function defaultVitals(): StoredVitals {
  return {
    uvIndex: 8,
    uvExposureMinutes: 15,
    inShade: false,
    waterPurchases: 2,
    minutesSinceLastWater: 25,
    foodPurchasesRecent: 1,
    crewSplitMinutes: 0,
    energyDrinkAtMs: null,
    alcoholDrinkAtMs: null,
    alcoholDrinksAtMs: [],
    everDroppedBelowThreshold: false,
    simOffsetMs: 0,
  };
}

function readStoredVitals(): StoredVitals {
  try {
    const raw = localStorage.getItem(VITALS_KEY);
    if (!raw) return defaultVitals();
    return { ...defaultVitals(), ...(JSON.parse(raw) as Partial<StoredVitals>) };
  } catch {
    return defaultVitals();
  }
}

export type CrewLink = { inCrew: boolean; online: boolean };

/**
 * Shelly's vitals. Solo, they're this phone's own. In a crew, Shelly is shared
 * (#38): this phone reports its own vitals and draws the crew average, with the
 * "crew apart" timer from live locations instead of the demo toggle.
 */
export function useAvatarVitals(crewLink: CrewLink = { inCrew: false, online: false }) {
  const [vitals, setVitals] = useState<StoredVitals>(readStoredVitals);
  const [clockMs, setClockMs] = useState(() => Date.now());
  const [activeAction, setActiveAction] = useState<ShellyActionAnimation | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastActionRef = useRef<{ action: ShellyActionAnimation; at: number } | null>(null);
  const clockOffsetMs = useClockOffset();
  const pins = usePins();
  const godDrinks = useDrinks();
  const sleepSignal = useSyncExternalStore(subscribeSleepSignal, getSleepSignal);

  useEffect(() => {
    localStorage.setItem(VITALS_KEY, JSON.stringify(vitals));
  }, [vitals]);

  useEffect(() => {
    const id = window.setInterval(() => setClockMs(Date.now()), 15_000);
    return () => {
      window.clearInterval(id);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const triggerAction = useCallback((action: ShellyActionAnimation, durationMs = 1900) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    lastActionRef.current = { action, at: Date.now() };
    setActiveAction(action);
    timerRef.current = window.setTimeout(() => {
      setActiveAction(null);
      timerRef.current = null;
    }, durationMs);
  }, []);

  // The festival clock (set for everyone) plus this phone's own "skip an hour".
  const nowMs = clockMs + clockOffsetMs + vitals.simOffsetMs;

  // Pinned values win over what the phone computed, until they are cleared.
  // They count as this person's own numbers in the crew average too.
  const own = useMemo(() => {
    const withDrinks = applyDrinks(vitals, godDrinks);
    return applyPins(
        {
          ...withDrinks,
          alcoholDrinksRecent: recentDrinks(withDrinks.alcoholDrinksAtMs, nowMs),
          // The estimate is stamped with real time, so it ages on the real clock.
          sleepHours: sleepHoursAt(clockMs, sleepSignal),
        },
        pins,
      );
  }, [vitals, pins, godDrinks, nowMs, clockMs, sleepSignal]);
  const report = useMemo(() => toVitalsReport(own), [own]);
  const { shared, fetchedAt } = useCrewAvatar(crewLink.inCrew, crewLink.online, report);

  // The crew's numbers when there is a crew. Pins are not applied again here:
  // they're already in this person's report, and re-applying them on one phone
  // would make that phone's Shelly differ from everyone else's.
  const effective = useMemo(
    () => (shared ? mergeSharedVitals(own, shared, clockMs) : own),
    [own, shared, clockMs],
  );

  // In a crew, the server decides Shelly's state once for everybody, so every
  // screen shows the same health and status line. With no fresh answer (no
  // signal), the phone works it out from the cached crew numbers.
  const evaluation = useMemo(
    () =>
      liveServerEvaluation(shared, fetchedAt, clockMs) ??
      evaluateAvatarState({ ...effective, nowMs }),
    [shared, fetchedAt, clockMs, effective, nowMs],
  );

  // Walk Shelly through each new stage with its studio animation.
  const prevStatusRef = useRef(evaluation.statusCode);
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = evaluation.statusCode;
    const action = transitionAction(prev, evaluation.statusCode);
    if (!action) return;
    const last = lastActionRef.current;
    const since = last ? Date.now() - last.at : Infinity;
    if (since < TAP_GRACE_MS || (last?.action === action && since < SAME_ACTION_GRACE_MS)) return;
    triggerAction(action, actionDurationMs(action));
  }, [evaluation.statusCode, triggerAction]);

  useEffect(() => setClockMs(Date.now()), [clockOffsetMs]);

  // Persist if health ever dropped below threshold so early-ticket tracking stays honest.
  useEffect(() => {
    if (!evaluation.aboveThreshold && !vitals.everDroppedBelowThreshold) {
      setVitals((prev) => ({ ...prev, everDroppedBelowThreshold: true }));
    }
  }, [evaluation.aboveThreshold, vitals.everDroppedBelowThreshold]);

  const drinkWater = useCallback(() => {
    triggerAction("drink_water", 1800);
    setVitals((prev) => ({
      ...prev,
      waterPurchases: prev.waterPurchases + 1,
      minutesSinceLastWater: 0,
    }));
  }, [triggerAction]);

  const eatFood = useCallback(() => {
    setVitals((prev) => {
      const nextFood = prev.foodPurchasesRecent + 1;
      triggerAction(nextFood >= 3 ? "burp" : "eat_food", 1850);
      return { ...prev, foodPurchasesRecent: nextFood };
    });
  }, [triggerAction]);

  const drinkEnergy = useCallback(() => {
    triggerAction("energy_boost", 1900);
    setVitals((prev) => ({
      ...prev,
      energyDrinkAtMs: festivalNow() + prev.simOffsetMs,
    }));
  }, [triggerAction]);

  const drinkAlcohol = useCallback(() => {
    setVitals((prev) => {
      const at = festivalNow() + prev.simOffsetMs;
      const drinks = [...prev.alcoholDrinksAtMs.filter((t) => at - t < ALCOHOL_WINDOW_MS), at];
      // One too many: the room starts spinning instead of the usual sip.
      if (drinks.length >= TOO_DRUNK_DRINKS) triggerAction("get_dizzy", actionDurationMs("get_dizzy"));
      else triggerAction("drink_potion", 2000);
      return { ...prev, alcoholDrinkAtMs: at, alcoholDrinksAtMs: drinks.slice(-20) };
    });
  }, [triggerAction]);

  const addSunExposure = useCallback(
    (minutes = 45) => {
      setVitals((prev) => {
        const nextUv = prev.uvExposureMinutes + minutes;
        if (nextUv >= 45 && prev.uvIndex >= 6 && !prev.inShade) {
          triggerAction("get_burnt", 1800);
        }
        return { ...prev, inShade: false, uvExposureMinutes: nextUv };
      });
    },
    [triggerAction],
  );

  const toggleShade = useCallback(() => {
    setVitals((prev) => ({
      ...prev,
      inShade: !prev.inShade,
      uvExposureMinutes: !prev.inShade ? 0 : prev.uvExposureMinutes,
    }));
  }, []);

  const toggleDehydration = useCallback(() => {
    setVitals((prev) => ({
      ...prev,
      minutesSinceLastWater: prev.minutesSinceLastWater >= 90 ? 10 : 120,
      waterPurchases: prev.minutesSinceLastWater >= 90 ? Math.max(1, prev.waterPurchases) : 0,
    }));
  }, []);

  const toggleCrewSplit = useCallback(() => {
    setVitals((prev) => ({
      ...prev,
      crewSplitMinutes: prev.crewSplitMinutes > 30 ? 0 : 45,
    }));
  }, []);

  const advanceTimeMinutes = useCallback((minutes: number) => {
    setVitals((prev) => ({
      ...prev,
      simOffsetMs: prev.simOffsetMs + minutes * 60_000,
    }));
    setClockMs(Date.now());
  }, []);

  const resetVitals = useCallback(() => {
    setActiveAction(null);
    setVitals(defaultVitals());
  }, []);

  const drinkWaterRef = useRef(drinkWater);
  const eatFoodRef = useRef(eatFood);
  drinkWaterRef.current = drinkWater;
  eatFoodRef.current = eatFood;

  // Purchases the server hands over play like a button press, except the drinks:
  // those only show the sip. The effect itself comes from the server's record of
  // them (see god/drinks.ts), so deleting the purchase takes the effect away.
  useEffect(
    () =>
      registerPurchaseHandlers({
        water: () => drinkWaterRef.current(),
        food: () => eatFoodRef.current(),
        energy: () => triggerAction("energy_boost", 1900),
        alcohol: () => triggerAction("drink_potion", 2000),
      }),
    [triggerAction],
  );

  return {
    vitals: effective,
    /** The crew's shared Shelly answer (null solo), for the crew pill and totals. */
    crewAvatar: shared,
    evaluation,
    activeAction,
    threshold: SURVIVAL_THRESHOLD,
    drinkWater,
    eatFood,
    drinkEnergy,
    drinkAlcohol,
    addSunExposure,
    toggleShade,
    toggleDehydration,
    toggleCrewSplit,
    advanceTimeMinutes,
    resetVitals,
  };
}
