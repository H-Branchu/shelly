import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, tokenStore, type AuthResponse, type User } from "../api";

type AuthState = {
  /** The logged-in user, or null when logged out. */
  user: User | null;
  /** True while we check a saved token on startup. */
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  signup: (username: string, password: string, displayName?: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On startup, if a token was saved, ask the backend who it belongs to.
  useEffect(() => {
    if (!tokenStore.get()) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then(setUser)
      .catch((e) => {
        // Only forget the token if the backend rejected it (not if it's offline).
        if (e instanceof ApiError && e.status === 401) tokenStore.clear();
      })
      .finally(() => setLoading(false));
  }, []);

  const accept = useCallback((res: AuthResponse) => {
    tokenStore.set(res.token);
    setUser(res.user);
  }, []);

  const login = useCallback(
    async (username: string, password: string) => accept(await api.login(username, password)),
    [accept],
  );

  const signup = useCallback(
    async (username: string, password: string, displayName?: string) =>
      accept(await api.signup(username, password, displayName)),
    [accept],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Logging out locally is what matters.
    }
    tokenStore.clear();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout }}>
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
