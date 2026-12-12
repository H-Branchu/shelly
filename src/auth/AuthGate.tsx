import type { ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { LoginPage } from "./LoginPage";

/**
 * Shows the login page until someone is logged in, then the app.
 * Account actions (log out, delete account) live in Settings → AccountPanel.
 *
 * Features that must work WITHOUT an account or signal (call for help, map of water
 * and medical tents) should be rendered outside <AuthGate> in main.tsx.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <LoginPage />;
  return <>{children}</>;
}
