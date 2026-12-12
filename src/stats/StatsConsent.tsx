import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { authErrorKey, useLang, type StringKey } from "../auth/i18n";
import "./stats.css";

/**
 * Privacy opt-in for the realtime stats table. Privacy by default: a user's
 * stats are invisible to everyone else until they turn this on.
 */
export function StatsConsent() {
  const { t } = useLang();
  const [shared, setShared] = useState<boolean | null>(null);
  const [error, setError] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      const res = await api.statsConsent();
      setShared(res.shared);
      setError(null);
    } catch (err) {
      setError(authErrorKey(err));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function toggle() {
    if (busy || shared === null) return;
    setBusy(true);
    try {
      const res = await api.setStatsConsent(!shared);
      setShared(res.shared);
      setError(null);
    } catch (err) {
      setError(authErrorKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stats-consent">
      <label className="stats-consent-check">
        <input
          type="checkbox"
          checked={shared === true}
          onChange={() => void toggle()}
          disabled={busy || shared === null}
        />
        {t("shareStats")}
      </label>
      <p className="stats-consent-hint">{t("shareStatsHint")}</p>
      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}