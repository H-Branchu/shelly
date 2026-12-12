import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, session, setUnauthorizedHandler, type AuthResponse, type User } from "../api";

type AuthState = {
  /** The logged-in user, or null when logged out. Available offline from the cache. */
  user: User | null;
  /** False when the device has no connection. */
  online: boolean;
  login: (username: string, password: string) => Promise<void>;
  signup: (
    username: string,
    password: string,
    displayName: string,
    is16OrOlder: boolean,
  ) => Promise<void>;
  demoLogin: (username: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  updateAvatar: (avatarUrl: string) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Start from the cached session: the app opens instantly, even with no signal.
  const [user, setUser] = useState<User | null>(() =>
    session.token() ? session.cachedUser() : null,
  );
  const [online, setOnline] = useState(navigator.onLine);

  const forget = useCallback(() => {
    session.wipe();
    setUser(null);
  }, []);

  // Track connectivity.
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  // Any request that gets 401 with our token means the session is gone server-side
  // (expired, logged out elsewhere, account deleted): log out on this device too.
  useEffect(() => {
    setUnauthorizedHandler(forget);
    return () => setUnauthorizedHandler(null);
  }, [forget]);

  // Whenever we're (back) online, quietly re-check the saved session and refresh
  // the cached profile. Network errors keep the cached session; only a 401 logs out.
  useEffect(() => {
    if (!online || !session.token()) return;
    api
      .me()
      .then((fresh) => {
        session.saveUser(fresh);
        setUser(fresh);
      })
      .catch(() => {});
  }, [online]);

  const accept = useCallback((res: AuthResponse) => {
    session.save(res.token, res.user);
    setUser(res.user);
  }, []);

  const login = useCallback(
    async (username: string, password: string) => accept(await api.login(username, password)),
    [accept],
  );

  const signup = useCallback(
    async (username: string, password: string, displayName: string, is16OrOlder: boolean) =>
      accept(await api.signup(username, password, displayName, is16OrOlder)),
    [accept],
  );

  const demoLogin = useCallback(
    async (username: string) => accept(await api.demoLogin(username)),
    [accept],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout(); // revoke the token server-side when we can
    } catch {
      // offline: still log out on this device
    }
    forget();
  }, [forget]);

  const deleteAccount = useCallback(
    async (password: string) => {
      await api.deleteAccount(password);
      forget();
    },
    [forget],
  );

  const updateAvatar = useCallback(async (avatarUrl: string) => {
    const updated = await api.updateAvatar(avatarUrl);
    session.saveUser(updated);
    setUser(updated);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, online, login, signup, demoLogin, logout, deleteAccount, updateAvatar }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Use anywhere inside <AuthProvider> to get the current user and auth actions. */
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
