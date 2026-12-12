import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, type User } from "../api";
import { ShellyStage } from "../shelly/ShellyStage";
import { OfflineMapTrigger } from "../map/OfflineMapModal";
import { useAuth } from "./AuthContext";
import { authErrorKey, useLang, type StringKey } from "./i18n";
import "./auth.css";

type Mode = "login" | "signup";

/** One-tap demo logins: only shown when built with VITE_DEMO_LOGIN=1 AND the backend runs with SHELLY_DEMO=1. */
const DEMO_UI = import.meta.env.VITE_DEMO_LOGIN === "1";

export function LoginPage() {
  const { login, signup, demoLogin, online } = useAuth();
  const { lang, setLang, t } = useLang();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [is16, setIs16] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false); // blocks double taps before React re-renders
  const [demoAccounts, setDemoAccounts] = useState<User[]>([]);

  useEffect(() => {
    if (DEMO_UI && online) api.demoAccounts().then(setDemoAccounts).catch(() => {});
  }, [online]);

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(authErrorKey(err));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "signup" && !is16) {
      setError("errAge");
      return;
    }
    run(() =>
      mode === "login"
        ? login(username.trim(), password)
        : signup(username.trim(), password, displayName.trim(), is16),
    );
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <ShellyStage size={210}>
          <span />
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
        </ShellyStage>

        <div className="auth-body">
        <h1 className="auth-title wordmark">Shelly</h1>
        <p className="auth-tagline">{mode === "login" ? t("taglineLogin") : t("taglineSignup")}</p>

        <OfflineMapTrigger />

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={mode === "login" ? "active" : ""}
            onClick={() => switchMode("login")}
          >
            {t("login")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={mode === "signup" ? "active" : ""}
            onClick={() => switchMode("signup")}
          >
            {t("signup")}
          </button>
        </div>

        {!online && <p className="auth-offline">{t("offline")}</p>}

        <form className="auth-form" onSubmit={submit}>
          <label>
            {t("username")}
            <input
              value={username}
              onChange={(e) => setUsername(e.currentTarget.value)}
              autoComplete="username"
              autoCapitalize="none"
              placeholder={t("usernamePlaceholder")}
              required
              minLength={mode === "signup" ? 3 : 1}
              maxLength={30}
              pattern={mode === "signup" ? "\\s*[A-Za-z0-9_.]+\\s*" : undefined}
            />
          </label>

          {mode === "signup" && (
            <label>
              <span>
                {t("displayName")} <span className="auth-optional">{t("optional")}</span>
              </span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.currentTarget.value)}
                placeholder={t("displayNamePlaceholder")}
                maxLength={50}
              />
            </label>
          )}

          <label>
            {t("password")}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={mode === "signup" ? 6 : 1}
              maxLength={128}
            />
          </label>

          {mode === "signup" && (
            <label className="auth-check">
              <input
                type="checkbox"
                checked={is16}
                onChange={(e) => setIs16(e.currentTarget.checked)}
              />
              {t("ageCheck")}
            </label>
          )}

          {error && (
            <p className="auth-error" role="alert">
              {t(error)}
            </p>
          )}

          <button type="submit" className="auth-submit" disabled={busy || !online}>
            {busy ? t("busy") : mode === "login" ? t("login") : t("createAccount")}
          </button>
        </form>

        {demoAccounts.length > 0 && (
          <div className="auth-demo">
            <p>{t("demoTitle")}</p>
            <div>
              {demoAccounts.map((u) => (
                <button
                  key={u.username}
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => demoLogin(u.username))}
                >
                  {u.display_name}
                </button>
              ))}
            </div>
          </div>
        )}
        </div>
      </div>
    </main>
  );
}
