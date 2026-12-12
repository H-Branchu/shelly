import type { ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { LoginPage } from "./LoginPage";
import "./auth.css";

/** Shows the login page until someone is logged in, then shows the app with a small top bar. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <main className="auth">
        <div className="auth-shell auth-loading" aria-label="Loading">
          🐚
        </div>
      </main>
    );
  }

  if (!user) return <LoginPage />;

  return (
    <>
      <header className="auth-bar">
        <span>
          Hi, <strong>{user.display_name}</strong> 👋
        </span>
        <button type="button" onClick={logout}>
          Log out
        </button>
      </header>
      {children}
    </>
  );
}
