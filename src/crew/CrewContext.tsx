import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ApiError, crewApi, STORAGE_PREFIX, type Crew } from "../api";
import { useAuth } from "../auth/AuthContext";

const CREW_KEY = `${STORAGE_PREFIX}crew`;
/** How often to check for new members / removals while the app is open. */
const REFRESH_MS = 30_000;

type CrewState = {
  /** The user's crew, or null if they're not in one. */
  crew: Crew | null;
  /** False until we know whether the user has a crew (from cache or server). */
  loaded: boolean;
  /** When the crew was last fetched from the server (ms), for the offline hint. */
  updatedAt: number | null;
  refresh: () => Promise<void>;
  create: (name: string) => Promise<void>;
  join: (code: string) => Promise<void>;
  rename: (name: string) => Promise<void>;
  newInvite: () => Promise<void>;
  leave: () => Promise<void>;
  disband: () => Promise<void>;
  removeMember: (id: number) => Promise<void>;
};

type Cached = { crew: Crew | null; updatedAt: number };

const CrewContext = createContext<CrewState | null>(null);

function readCache(): Cached | null {
  try {
    const raw = localStorage.getItem(CREW_KEY);
    const parsed = raw === null ? null : JSON.parse(raw);
    return parsed && "updatedAt" in parsed ? parsed : null;
  } catch {
    return null;
  }
}

/** Keeps the logged-in user's crew in sync. Render inside <AuthGate>. */
export function CrewProvider({ children }: { children: ReactNode }) {
  const { online } = useAuth();
  // Start from the cache so the crew shows instantly, even offline.
  const [state, setState] = useState(() => {
    const cached = readCache();
    return {
      crew: cached?.crew ?? null,
      loaded: cached !== null,
      updatedAt: cached?.updatedAt ?? null,
    };
  });

  const store = useCallback((next: Crew | null) => {
    const cached: Cached = { crew: next, updatedAt: Date.now() };
    localStorage.setItem(CREW_KEY, JSON.stringify(cached));
    setState({ crew: next, loaded: true, updatedAt: cached.updatedAt });
  }, []);

  const refresh = useCallback(async () => {
    try {
      store(await crewApi.get());
    } catch {
      // offline or server down: keep showing the cached crew
    }
  }, [store]);

  // Refresh when we come online, when the app comes back to the front, and every 30s.
  useEffect(() => {
    if (!online) return;
    refresh();
    const onFocus = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onFocus);
    const timer = setInterval(() => document.visibilityState === "visible" && refresh(), REFRESH_MS);
    return () => {
      document.removeEventListener("visibilitychange", onFocus);
      clearInterval(timer);
    };
  }, [online, refresh]);

  /** Run a crew action. A 404/403 means our view is stale (e.g. we were removed): re-sync. */
  const act = useCallback(
    async (action: () => Promise<Crew | null>) => {
      try {
        store(await action());
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 403)) refresh();
        throw err;
      }
    },
    [store, refresh],
  );

  const value: CrewState = {
    ...state,
    refresh,
    create: (name) => act(() => crewApi.create(name)),
    join: (code) => act(() => crewApi.join(code)),
    rename: (name) => act(() => crewApi.rename(name)),
    newInvite: () => act(() => crewApi.newInvite()),
    removeMember: (id) => act(() => crewApi.removeMember(id)),
    leave: () => act(() => crewApi.leave().then(() => null)),
    disband: () => act(() => crewApi.disband().then(() => null)),
  };

  return <CrewContext.Provider value={value}>{children}</CrewContext.Provider>;
}

/** The current user's crew (shared avatar, members, invite code) and crew actions. */
export function useCrew(): CrewState {
  const ctx = useContext(CrewContext);
  if (!ctx) throw new Error("useCrew must be used inside <CrewProvider>");
  return ctx;
}
