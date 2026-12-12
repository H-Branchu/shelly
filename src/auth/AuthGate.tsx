import { useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { authErrorKey, useLang, type StringKey } from "./i18n";
import { LoginPage } from "./LoginPage";
import {
  CUTE_PFP_STYLES,
  defaultPfpUrl,
  parsePfpStyle,
  randomCutePfpUrl,
  type CutePfpStyle,
} from "./pfp";
import "./auth.css";

/**
 * Shows the login page until someone is logged in, then the app with a small top bar.
 *
 * Features that must work WITHOUT an account or signal (call for help, map of water
 * and medical tents) should be rendered outside <AuthGate> in main.tsx.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { user, online, logout, deleteAccount, updateAvatar } = useAuth();
  const { t } = useLang();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pfpStyle, setPfpStyle] = useState<CutePfpStyle>("fun-emoji");
  const [previewPfp, setPreviewPfp] = useState<string>("");
  const [pfpBusy, setPfpBusy] = useState(false);
  const [pfpSaved, setPfpSaved] = useState(false);
  const [pfpError, setPfpError] = useState<StringKey | null>(null);

  if (!user) return <LoginPage />;

  const activeAvatar = user.avatar_url || defaultPfpUrl(user.username);

  function openSettings() {
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    setPfpStyle(parsePfpStyle(activeAvatar));
    setPreviewPfp(activeAvatar);
    setPfpSaved(false);
    setPfpError(null);
    setSettingsOpen(true);
  }

  function handleStyleChange(nextStyle: CutePfpStyle) {
    setPfpStyle(nextStyle);
    setPreviewPfp(randomCutePfpUrl(nextStyle));
    setPfpSaved(false);
    setPfpError(null);
  }

  function handleRandomizePfp() {
    setPreviewPfp(randomCutePfpUrl(pfpStyle));
    setPfpSaved(false);
    setPfpError(null);
  }

  async function handleSavePfp() {
    if (pfpBusy || !previewPfp) return;
    setPfpBusy(true);
    setPfpSaved(false);
    setPfpError(null);
    try {
      await updateAvatar(previewPfp);
      setPfpSaved(true);
    } catch (err) {
      setPfpError(authErrorKey(err));
    } finally {
      setPfpBusy(false);
    }
  }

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
        <span className="auth-user">
          <img
            className="auth-avatar"
            src={activeAvatar}
            alt={user.display_name}
          />
          <span>
            {t("hi")}, <strong>{user.display_name}</strong> 👋
            {!online && <span className="auth-badge">{t("offlineBadge")}</span>}
          </span>
        </span>
        <span className="auth-bar-actions">
          <button type="button" className="auth-link" onClick={openSettings}>
            {t("settings")}
          </button>
          <button type="button" className="auth-link" onClick={() => setDeleting((d) => !d)}>
            {t("deleteAccount")}
          </button>
          <button type="button" onClick={logout}>
            {t("logout")}
          </button>
        </span>
      </header>

      {settingsOpen && (
        <section className="auth-settings" aria-label={t("settings")}>
          <div className="auth-settings-header">
            <strong>{t("settings")}</strong>
            <button
              type="button"
              className="auth-link"
              onClick={() => setSettingsOpen(false)}
            >
              {t("close")}
            </button>
          </div>

          <div className="pfp-editor">
            <img
              className="pfp-preview"
              src={previewPfp || activeAvatar}
              alt={t("profilePicture")}
            />
            <div className="pfp-controls">
              <label className="pfp-style-label">
                <span>{t("pfpStyle")}</span>
                <select
                  value={pfpStyle}
                  onChange={(e) =>
                    handleStyleChange(e.currentTarget.value as CutePfpStyle)
                  }
                >
                  {CUTE_PFP_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </label>

              <div className="pfp-buttons">
                <button type="button" onClick={handleRandomizePfp}>
                  {t("randomizePfp")}
                </button>
                <button
                  type="button"
                  className="auth-submit"
                  onClick={() => void handleSavePfp()}
                  disabled={pfpBusy || !online || previewPfp === activeAvatar}
                >
                  {pfpBusy ? t("busy") : t("save")}
                </button>
              </div>

              {pfpSaved && <p className="pfp-saved">{t("pfpSaved")}</p>}
              {pfpError && (
                <p className="auth-error" role="alert">
                  {t(pfpError)}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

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
