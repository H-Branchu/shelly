import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ShellyActionAnimation,
  ShellyBaseState,
  ShellyDeathAnimation,
} from "./types";

export interface ShellyMachineSnapshot {
  baseState: ShellyBaseState;
  activeAction: ShellyActionAnimation | null;
  activeDeath: ShellyDeathAnimation | null;
  pearlOpen: boolean;
  isDead: boolean;
}

export function useShellyStateMachine(initialState: ShellyBaseState = "idle") {
  const [baseState, setBaseStateInternal] =
    useState<ShellyBaseState>(initialState);
  const [activeAction, setActiveAction] =
    useState<ShellyActionAnimation | null>(null);
  const [activeDeath, setActiveDeath] = useState<ShellyDeathAnimation | null>(
    null,
  );
  const [pearlOpen, setPearlOpen] = useState(false);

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
      setActiveDeath(null);
      setPearlOpen(false);
      setBaseStateInternal(next);
    },
    [clearTimer],
  );

  const triggerAction = useCallback(
    (
      action: ShellyActionAnimation,
      nextBaseState?: ShellyBaseState,
      durationMs = 1900,
    ) => {
      clearTimer();
      setActiveDeath(null);
      setPearlOpen(false);
      setActiveAction(action);

      timerRef.current = window.setTimeout(() => {
        setActiveAction(null);
        if (nextBaseState) {
          setBaseStateInternal(nextBaseState);
        }
        timerRef.current = null;
      }, durationMs);
    },
    [clearTimer],
  );

  const triggerDeath = useCallback(
    (death: ShellyDeathAnimation) => {
      clearTimer();
      setActiveAction(null);
      setPearlOpen(false);
      setActiveDeath(death);
    },
    [clearTimer],
  );

  const revive = useCallback(() => {
    clearTimer();
    setActiveDeath(null);
    setActiveAction(null);
    setBaseStateInternal("idle");
  }, [clearTimer]);

  const openPearl = useCallback(() => {
    clearTimer();
    setActiveAction(null);
    setActiveDeath(null);
    setPearlOpen(true);
  }, [clearTimer]);

  const closePearl = useCallback(() => {
    setPearlOpen(false);
  }, []);

  return {
    state: {
      baseState,
      activeAction,
      activeDeath,
      pearlOpen,
      isDead: activeDeath !== null,
    } satisfies ShellyMachineSnapshot,
    setBaseState,
    triggerAction,
    triggerDeath,
    revive,
    openPearl,
    closePearl,
  };
}
