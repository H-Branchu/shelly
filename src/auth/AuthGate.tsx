import { useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { authErrorKey, useLang, type StringKey } from "./i18n";
import { LoginPage } from "./LoginPage";
import "./auth.css";

/**
 * Shows the login page until someone is logged in, then the app with a small top bar.
 *
 * Features that must work WITHOUT an account or signal (call for help, map of water
 * and medical tents) should be rendered outside <AuthGate> in main.tsx.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { user, online, logout, deleteAccount } = useAuth();
  const { t } = useLang();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return <LoginPage />;

  async function confirmDelete(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      setDeleting(false);
      setPassword("");
      setBusy(false);
    } catch (err) {
      setError(authErrorKey(err));
      setBusy(false);
    }
  }

  return (
    <>
      <header className="auth-bar">
        <span>
          {t("hi")}, <strong>{user.display_name}</strong> 👋
          {!online && <span className="auth-badge">{t("offlineBadge")}</span>}
        </span>
        <span className="auth-bar-actions">
          <button type="button" className="auth-link" onClick={() => setDeleting((d) => !d)}>
            {t("deleteAccount")}
          </button>
          <button type="button" onClick={logout}>
            {t("logout")}
          </button>
        </span>
      </header>

      {deleting && (
        <form className="auth-delete" onSubmit={confirmDelete}>
          <p>{t("deleteConfirm")}</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            autoComplete="current-password"
            aria-label={t("password")}
            required
          />
          {error && (
            <p className="auth-error" role="alert">
              {t(error)}
            </p>
          )}
          <div>
            <button type="button" onClick={() => setDeleting(false)}>
              {t("cancel")}
            </button>
            <button type="submit" className="auth-danger" disabled={busy || !online}>
              {t("deleteForever")}
            </button>
          </div>
        </form>
      )}

      {children}
    </>
  );
}
