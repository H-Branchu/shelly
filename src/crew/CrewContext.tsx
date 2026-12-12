import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { crewApi, STORAGE_PREFIX, type Crew } from "../api";
import { useAuth } from "../auth/AuthContext";

const CREW_KEY = `${STORAGE_PREFIX}crew`;
/** How often to check for new members / removals while the app is open. */
const REFRESH_MS = 30_000;

type CrewState = {
  /** The user's crew, or null if they're not in one. */
  crew: Crew | null;
  /** False until we know whether the user has a crew (from cache or server). */
  loaded: boolean;
  refresh: () => Promise<void>;
  create: (name: string) => Promise<void>;
  join: (code: string) => Promise<void>;
  newInvite: () => Promise<void>;
  leave: () => Promise<void>;
  removeMember: (id: number) => Promise<void>;
};

const CrewContext = createContext<CrewState | null>(null);

function readCache(): { known: boolean; crew: Crew | null } {
  const raw = localStorage.getItem(CREW_KEY);
  if (raw === null) return { known: false, crew: null };
  try {
    return { known: true, crew: JSON.parse(raw) };
  } catch {
    return { known: false, crew: null };
  }
}

/** Keeps the logged-in user's crew in sync. Render inside <AuthGate>. */
export function CrewProvider({ children }: { children: ReactNode }) {
  const { online } = useAuth();
  // Start from the cache so the crew shows instantly, even offline.
  const [{ crew, loaded }, setState] = useState(() => {
    const cached = readCache();
    return { crew: cached.crew, loaded: cached.known };
  });

  const store = useCallback((next: Crew | null) => {
    localStorage.setItem(CREW_KEY, JSON.stringify(next));
    setState({ crew: next, loaded: true });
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

  const create = useCallback(async (name: string) => store(await crewApi.create(name)), [store]);
  const join = useCallback(async (code: string) => store(await crewApi.join(code)), [store]);
  const newInvite = useCallback(async () => store(await crewApi.newInvite()), [store]);
  const removeMember = useCallback(
    async (id: number) => store(await crewApi.removeMember(id)),
    [store],
  );
  const leave = useCallback(async () => {
    await crewApi.leave();
    store(null);
  }, [store]);

  return (
    <CrewContext.Provider
      value={{ crew, loaded, refresh, create, join, newInvite, leave, removeMember }}
    >
      {children}
    </CrewContext.Provider>
  );
}

/** The current user's crew (shared avatar, members, invite code) and crew actions. */
export function useCrew(): CrewState {
  const ctx = useContext(CrewContext);
  if (!ctx) throw new Error("useCrew must be used inside <CrewProvider>");
  return ctx;
}
