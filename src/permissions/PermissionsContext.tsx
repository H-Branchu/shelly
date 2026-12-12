import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authErrorKey, type StringKey } from "../auth/i18n";
import {
  canCompleteChecklist,
  grantPermission,
  isAndroidTauri,
  isChecklistDone,
  loadPermissionStates,
  markChecklistDone,
  probePermissions,
  savePermissionStates,
  type PermissionId,
  type PermissionsMap,
} from "./permissions";

type PermissionsContextValue = {
  android: boolean;
  done: boolean;
  states: PermissionsMap;
  busyId: PermissionId | null;
  /** Already translated by the caller; kept as a key so the language can switch. */
  error: StringKey | null;
  canContinue: boolean;
  request: (id: PermissionId) => Promise<void>;
  refresh: () => Promise<void>;
  complete: () => void;
  /** Escape hatch: no signal or a permission the OS refuses must never trap a user. */
  skip: () => void;
  reopenChecklist: () => void;
};

const PermissionsContext = createContext<PermissionsContextValue | null>(null);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const android = useMemo(() => isAndroidTauri(), []);
  const [done, setDone] = useState<boolean>(() => isChecklistDone());
  const [states, setStates] = useState<PermissionsMap>(loadPermissionStates);
  const [busyId, setBusyId] = useState<PermissionId | null>(null);
  const [error, setError] = useState<StringKey | null>(null);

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
        // null means the server could not be asked: keep what we know.
        statsTable: probed.statsTable ?? prev.statsTable,
      };
    });
  }, [android]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    savePermissionStates(states);
  }, [states]);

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
        // Raw errors are network/timeout noise ("network", "The operation was
        // aborted") in a language the audience may not read; show real copy.
        setError(authErrorKey(err));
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

  // Festival wifi dies, and an OS can refuse a permission for good. Neither may
  // lock a logged-in user out of the offline map or the SOS button: skipping
  // just records that the checklist is done, and Settings keeps a "Review
  // checklist" button for later.
  const skip = useCallback(() => {
    markChecklistDone(true);
    setDone(true);
  }, []);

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
      skip,
      reopenChecklist,
    }),
    [android, done, states, busyId, error, canContinue, request, refresh, complete, skip, reopenChecklist],
  );

  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
}

export function usePermissions(): PermissionsContextValue {
  const ctx = useContext(PermissionsContext);
  if (!ctx) throw new Error("usePermissions must be used inside <PermissionsProvider>");
  return ctx;
}
