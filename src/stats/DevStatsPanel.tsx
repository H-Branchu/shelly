import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { authErrorKey, useLang, type StringKey } from "../auth/i18n";
import { Panel } from "../ui/Panel";
import "./stats.css";

/**
 * Dev menu to edit your own realtime stats directly (handy on web/desktop
 * where Android Health Connect / Usage Access sensors aren't available).
 */
export function DevStatsPanel() {
  const { t } = useLang();
  const [steps, setSteps] = useState(0);
  const [sleepHours, setSleepHours] = useState(7);
  const [waterMl, setWaterMl] = useState(1000);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);

  useEffect(() => {
    let active = true;
    api
      .myStats()
      .then((mine) => {
        if (!active) return;
        setSteps(mine.steps);
        setSleepHours(mine.sleep_hours);
        setWaterMl(mine.water_ml);
      })
      .catch(() => {
        // Offline or no stats row yet; keep defaults.
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await api.pushStats({
        steps: Math.max(0, Math.round(steps)),
        sleep_hours: Math.max(0, Math.min(24, Number(sleepHours))),
        water_ml: Math.max(0, Math.round(waterMl)),
      });
      setSteps(updated.steps);
      setSleepHours(updated.sleep_hours);
      setWaterMl(updated.water_ml);
      setSaved(true);
    } catch (err) {
      setError(authErrorKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel tone="sky" icon="🧪" title={t("devStatsTitle")}>
      <p className="muted">{t("devStatsIntro")}</p>
      <form className="battery-form" onSubmit={(e) => void save(e)}>
        <label className="field">
          <span>{t("steps")}</span>
          <input
            type="number"
            min={0}
            step={100}
            value={steps}
            onChange={(e) => setSteps(Number(e.currentTarget.value) || 0)}
          />
        </label>
        <label className="field">
          <span>{t("sleepHours")}</span>
          <input
            type="number"
            min={0}
            max={24}
            step={0.5}
            value={sleepHours}
            onChange={(e) => setSleepHours(Number(e.currentTarget.value) || 0)}
          />
        </label>
        <label className="field">
          <span>{t("waterMl")}</span>
          <input
            type="number"
            min={0}
            step={250}
            value={waterMl}
            onChange={(e) => setWaterMl(Number(e.currentTarget.value) || 0)}
          />
        </label>
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? t("busy") : t("devStatsSave")}
        </button>
      </form>
      {saved && <p className="pfp-saved">{t("devStatsSaved")}</p>}
      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}
    </Panel>
  );
}
