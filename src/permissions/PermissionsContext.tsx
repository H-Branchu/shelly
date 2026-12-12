import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  canCompleteChecklist,
  grantPermission,
  initialPermissions,
  isAndroidTauri,
  isChecklistDone,
  markChecklistDone,
  probePermissions,
  type PermissionId,
  type PermissionsMap,
} from "./permissions";

type PermissionsContextValue = {
  android: boolean;
  done: boolean;
  states: PermissionsMap;
  busyId: PermissionId | null;
  error: string | null;
  canContinue: boolean;
  request: (id: PermissionId) => Promise<void>;
  refresh: () => Promise<void>;
  complete: () => void;
  reopenChecklist: () => void;
};

const PermissionsContext = createContext<PermissionsContextValue | null>(null);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const android = useMemo(() => isAndroidTauri(), []);
  const [done, setDone] = useState<boolean>(() => isChecklistDone());
  const [states, setStates] = useState<PermissionsMap>(initialPermissions);
  const [busyId, setBusyId] = useState<PermissionId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const probed = await probePermissions(android);
    setStates((prev) => {
      // Preserve any already-granted items (e.g. web toggles or steps which has
      // no separate silent check API) while adopting newly detected grants.
      return {
        location: probed.location === "granted" ? "granted" : prev.location,
        notifications: probed.notifications === "granted" ? "granted" : prev.notifications,
        steps: probed.steps === "granted" ? "granted" : prev.steps,
        phoneActivity:
          probed.phoneActivity === "granted"
            ? "granted"
            : probed.phoneActivity === "denied"
              ? "denied"
              : prev.phoneActivity,
        statsTable: probed.statsTable,
      };
    });
  }, [android]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Returning from Android Settings (e.g. Usage Access) does not fire a callback;
  // re-probe on window focus so the checklist updates automatically.
  useEffect(() => {
    if (!android || done) return;
    const onFocus = () => {
      void refresh();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [android, done, refresh]);

  const request = useCallback(
    async (id: PermissionId) => {
      if (busyId !== null) return;
      setBusyId(id);
      setError(null);
      try {
        const nextState = await grantPermission(id, android);
        setStates((prev) => ({ ...prev, [id]: nextState }));
      } catch (err) {
        setStates((prev) => ({ ...prev, [id]: "denied" }));
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyId(null);
      }
    },
    [android, busyId],
  );

  const canContinue = canCompleteChecklist(states);

  const complete = useCallback(() => {
    if (!canCompleteChecklist(states)) return;
    markChecklistDone(true);
    setDone(true);
  }, [states]);

  const reopenChecklist = useCallback(() => {
    markChecklistDone(false);
    setDone(false);
    void refresh();
  }, [refresh]);

  const value = useMemo<PermissionsContextValue>(
    () => ({
      android,
      done,
      states,
      busyId,
      error,
      canContinue,
      request,
      refresh,
      complete,
      reopenChecklist,
    }),
    [android, done, states, busyId, error, canContinue, request, refresh, complete, reopenChecklist],
  );

  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
}

export function usePermissions(): PermissionsContextValue {
  const ctx = useContext(PermissionsContext);
  if (!ctx) throw new Error("usePermissions must be used inside <PermissionsProvider>");
  return ctx;
}
