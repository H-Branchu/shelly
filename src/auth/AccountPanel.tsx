import { useState, type FormEvent } from "react";
import { Panel } from "../ui/Panel";
import { useAuth } from "./AuthContext";
import { authErrorKey, useLang, type StringKey } from "./i18n";
import {
  CUTE_PFP_STYLES,
  defaultPfpUrl,
  parsePfpStyle,
  randomCutePfpUrl,
  type CutePfpStyle,
} from "./pfp";
import "./auth.css";

/** Who's logged in, language, log out and the GDPR "delete my account" flow. */
export function AccountPanel() {
  const { user, online, logout, deleteAccount, updateAvatar } = useAuth();
  const { lang, setLang, t } = useLang();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);

  const [editingPfp, setEditingPfp] = useState(false);
  const [pfpStyle, setPfpStyle] = useState<CutePfpStyle>("fun-emoji");
  const [previewPfp, setPreviewPfp] = useState("");
  const [pfpBusy, setPfpBusy] = useState(false);
  const [pfpSaved, setPfpSaved] = useState(false);
  const [pfpError, setPfpError] = useState<StringKey | null>(null);

  if (!user) return null;

  const activeAvatar = user.avatar_url || defaultPfpUrl(user.username);

  function togglePfpEditor() {
    if (!editingPfp) {
      setPfpStyle(parsePfpStyle(activeAvatar));
      setPreviewPfp(activeAvatar);
      setPfpSaved(false);
      setPfpError(null);
    }
    setEditingPfp((open) => !open);
  }

  function changePfpStyle(next: CutePfpStyle) {
    setPfpStyle(next);
    setPreviewPfp(randomCutePfpUrl(next));
    setPfpSaved(false);
    setPfpError(null);
  }

  function randomizePfp() {
    setPreviewPfp(randomCutePfpUrl(pfpStyle));
    setPfpSaved(false);
    setPfpError(null);
  }

  async function savePfp() {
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
    } catch (err) {
      setError(authErrorKey(err));
    }
    setBusy(false);
  }

  return (
    <Panel tone="sun" icon="👤" title={t("account")}>
      <div className="account-who">
        <img className="account-avatar" src={activeAvatar} alt={user.display_name} />
        <span className="account-name">
          <strong>{user.display_name}</strong>
          <small>@{user.username}</small>
        </span>
        {!online && <span className="auth-badge">{t("offlineBadge")}</span>}
      </div>

      <button type="button" onClick={togglePfpEditor} aria-expanded={editingPfp}>
        {t("profilePicture")}
      </button>

      {editingPfp && (
        <div className="pfp-editor">
          <img className="pfp-preview" src={previewPfp || activeAvatar} alt={t("profilePicture")} />
          <div className="pfp-controls">
            <label className="pfp-style-label">
              <span>{t("pfpStyle")}</span>
              <select
                value={pfpStyle}
                onChange={(e) => changePfpStyle(e.currentTarget.value as CutePfpStyle)}
              >
                {CUTE_PFP_STYLES.map((style) => (
                  <option key={style} value={style}>
                    {style}
                  </option>
                ))}
              </select>
            </label>
            <div className="pfp-buttons">
              <button type="button" onClick={randomizePfp}>
                {t("randomizePfp")}
              </button>
              <button
                type="button"
                className="auth-submit"
                onClick={() => void savePfp()}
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
      )}

      <div className="account-row">
        <span>{t("language")}</span>
        <div className="auth-lang">
          <button
            type="button"
            className={lang === "en" ? "active" : ""}
            onClick={() => setLang("en")}
          >
            EN
          </button>
          <button
            type="button"
            className={lang === "ro" ? "active" : ""}
            onClick={() => setLang("ro")}
          >
            RO
          </button>
        </div>
      </div>

      <div className="account-actions">
        <button type="button" onClick={logout}>
          {t("logout")}
        </button>
        <button type="button" className="auth-link" onClick={() => setDeleting((d) => !d)}>
          {t("deleteAccount")}
        </button>
      </div>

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
    </Panel>
  );
}
