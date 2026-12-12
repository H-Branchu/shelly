import type { ReactNode } from "react";
import { useLang, type StringKey } from "../auth/i18n";
import { PERMISSION_IDS, type PermissionId, type PermissionState } from "./permissions";
import { usePermissions } from "./PermissionsContext";
import "./permissions.css";

type ItemMeta = {
  icon: string;
  titleKey: StringKey;
  descKey: StringKey;
};

export const PERMISSION_META: Record<PermissionId, ItemMeta> = {
  location: {
    icon: "📍",
    titleKey: "permLocationTitle",
    descKey: "permLocationDesc",
  },
  notifications: {
    icon: "🔔",
    titleKey: "permNotifTitle",
    descKey: "permNotifDesc",
  },
  steps: {
    icon: "👟",
    titleKey: "permStepsTitle",
    descKey: "permStepsDesc",
  },
  phoneActivity: {
    icon: "📵",
    titleKey: "permPhoneTitle",
    descKey: "permPhoneDesc",
  },
  statsTable: {
    icon: "📊",
    titleKey: "permStatsTitle",
    descKey: "permStatsDesc",
  },
};

function statusLabel(state: PermissionState, t: (key: StringKey) => string): string {
  switch (state) {
    case "granted":
      return t("permGranted");
    case "denied":
      return t("permDenied");
    case "pending":
      return t("permPending");
  }
}

/**
 * Full-screen onboarding gate: ensures the user goes through every app
 * permission (including the realtime stats table opt-in) before entering Shelly.
 */
export function PermissionsGate({ children }: { children: ReactNode }) {
  const { android, done, states, busyId, error, canContinue, request, complete, skip } =
    usePermissions();
  const { t } = useLang();

  if (done) return <>{children}</>;

  const grantedCount = PERMISSION_IDS.filter((id) => states[id] === "granted").length;

  return (
    <main className="perm-gate">
      <div className="perm-card">
        <header className="perm-head">
          <span className="perm-shell" aria-hidden>
            🐚
          </span>
          <h1>{t("permTitle")}</h1>
          <p className="perm-intro">{t("permIntro")}</p>
          {!android && <p className="perm-web-note">{t("permWebNote")}</p>}
        </header>

        <ul className="perm-list">
          {PERMISSION_IDS.map((id) => {
            const meta = PERMISSION_META[id];
            const state = states[id];
            const isBusy = busyId === id;
            const granted = state === "granted";
            return (
              <li key={id} className={`perm-item perm-${state}`}>
                <span className="perm-icon" aria-hidden>
                  {meta.icon}
                </span>
                <div className="perm-copy">
                  <strong>{t(meta.titleKey)}</strong>
                  <small>{t(meta.descKey)}</small>
                </div>
                <button
                  type="button"
                  className={`perm-btn ${granted ? "perm-btn-done" : ""}`}
                  onClick={() => void request(id)}
                  disabled={granted || busyId !== null}
                >
                  {isBusy
                    ? t("busy")
                    : granted
                      ? `✓ ${statusLabel(state, t)}`
                      : state === "denied"
                        ? t("permRetry")
                        : t("permAllow")}
                </button>
              </li>
            );
          })}
        </ul>

        {error && (
          <p className="auth-error" role="alert">
            {t(error)}
          </p>
        )}

        {error && <p className="perm-offline-hint">{t("permOfflineHint")}</p>}

        <footer className="perm-footer">
          <span className="perm-progress">
            {grantedCount} / {PERMISSION_IDS.length}
          </span>
          <div className="perm-actions">
            {/* Never trap a user behind a prompt: no signal, or a permission
                the OS refuses, must not hide the map and the SOS button. */}
            <button type="button" className="auth-link perm-skip" onClick={skip}>
              {t("permSkip")}
            </button>
            <button
              type="button"
              className="auth-submit perm-continue"
              onClick={complete}
              disabled={!canContinue}
            >
              {t("permContinue")}
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}
