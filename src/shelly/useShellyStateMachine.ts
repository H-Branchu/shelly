import { useCallback, useEffect, useRef, useState } from "react";
import type { ShellyActionAnimation, ShellyBaseState } from "./types";

export interface ShellyMachineSnapshot {
  baseState: ShellyBaseState;
  activeAction: ShellyActionAnimation | null;
}

/** The studio's remote control: hold a mood, or play one action and land in the mood it leads to. */
export function useShellyStateMachine(initialState: ShellyBaseState = "idle") {
  const [baseState, setBaseStateInternal] = useState<ShellyBaseState>(initialState);
  const [activeAction, setActiveAction] = useState<ShellyActionAnimation | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const setBaseState = useCallback(
    (next: ShellyBaseState) => {
      clearTimer();
      setActiveAction(null);
      setBaseStateInternal(next);
    },
    [clearTimer],
  );

  const triggerAction = useCallback(
    (action: ShellyActionAnimation, nextBaseState?: ShellyBaseState, durationMs = 1900) => {
      clearTimer();
      setActiveAction(action);
      timerRef.current = window.setTimeout(() => {
        setActiveAction(null);
        if (nextBaseState) setBaseStateInternal(nextBaseState);
        timerRef.current = null;
      }, durationMs);
    },
    [clearTimer],
  );

  return {
    state: { baseState, activeAction } satisfies ShellyMachineSnapshot,
    setBaseState,
    triggerAction,
  };
}
