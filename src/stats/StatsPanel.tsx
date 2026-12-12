import { useCallback, useEffect, useState } from "react";
import { api, type StatsRow } from "../api";
import { useAuth } from "../auth/AuthContext";
import { shiftToFestival } from "../clock";
import { authErrorKey, useLang, type StringKey } from "../auth/i18n";
import { Panel } from "../ui/Panel";
import { StatsConsent } from "./StatsConsent";
import { crewStatsTotals } from "./totals";
import "./stats.css";

const POLL_MS = 5_000;

/**
 * The realtime stats table: you and your crewmates who opted in, most steps
 * first. The backend scopes it to the crew; strangers never show up here.
 *
 * Polls while the panel is mounted. Network errors keep the last known rows on
 * screen (festival wifi), and a real 401 is handled globally by the api layer.
 */
export function StatsPanel() {
  const { user } = useAuth();
  const { t } = useLang();
  const [rows, setRows] = useState<StatsRow[]>([]);
  const [error, setError] = useState<StringKey | null>(null);
  const [loading, setLoading] = useState(true);

  const poll = useCallback(async () => {
    try {
      const next = await api.statsTable();
      setRows(next);
      setError(null);
    } catch (err) {
      setError(authErrorKey(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void poll();
    const id = setInterval(() => void poll(), POLL_MS);
    return () => clearInterval(id);
  }, [poll]);

  const totals = crewStatsTotals(rows);

  return (
    <Panel tone="sun" title={t("statsTitle")}>
      <StatsConsent />
      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}
      {rows.length === 0 && !error && (
        <p className="muted">{loading ? t("busy") : t("noStatsYet")}</p>
      )}
      {rows.length > 0 && (
        // Swipeable: five columns do not fit a 360px phone, and clipping the
        // water total is worse than a sideways scroll inside the card.
        <div className="stats-table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th>{t("username")}</th>
                <th>{t("steps")}</th>
                <th>{t("sleepHours")}</th>
                <th>{t("waterMl")}</th>
                <th>{t("statsEnergy")}</th>
                <th>{t("statsAlcohol")}</th>
                <th>{t("statsFood")}</th>
                <th>{t("updated")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isYou = row.user_id === user?.id;
                return (
                  <tr key={row.user_id} className={isYou ? "stats-you" : undefined}>
                    <td>
                      {row.display_name}
                      {isYou && <span className="stats-badge">{t("you")}</span>}
                    </td>
                    <td>{row.steps.toLocaleString()}</td>
                    <td>{row.sleep_hours}</td>
                    <td>{row.water_ml.toLocaleString()}</td>
                    <td>{row.energy_drinks}</td>
                    <td>{row.alcoholic_drinks}</td>
                    <td>{row.food_items}</td>
                    <td>{shiftToFestival(row.updated_at).toLocaleTimeString()}</td>
                  </tr>
                );
              })}
            </tbody>
            {rows.length > 1 && (
              // The same crew totals the shared Shelly shows on Home: opted-in rows only.
              <tfoot>
                <tr className="stats-total">
                  <td>{t("statsCrewTotal")}</td>
                  <td>{totals.steps.toLocaleString()}</td>
                  <td>—</td>
                  <td>{totals.water_ml.toLocaleString()}</td>
                  <td>{totals.energy_drinks}</td>
                  <td>{totals.alcoholic_drinks}</td>
                  <td>{totals.food_items}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </Panel>
  );
}