import { useState, type ReactNode } from "react";
import { useLang } from "../auth/i18n";
import { useCrew } from "./CrewContext";
import { CrewSetup } from "./CrewSetup";
import { clearCodeFromLink, codeFromLink } from "./invite";
import "./crew.css";

/**
 * After login: if you're not in a crew yet, shows the create/join screen
 * (an invite link pre-fills the code, even if you had to log in first).
 * Once you're in one, shows the app; the Home / My crew / Settings tabs live in App.
 */
export function CrewGate({ children }: { children: ReactNode }) {
  const { crew, loaded } = useCrew();
  const { t } = useLang();
  const [pendingCode, setPendingCode] = useState(codeFromLink);

  if (!loaded) {
    return (
      <main className="auth">
        <div className="auth-shell auth-loading" role="status" aria-label={t("loadingCrew")}>
          🐚
        </div>
      </main>
    );
  }

  if (!crew) return <CrewSetup />;

  // Opened someone's invite while already in a crew: we decided one crew per
  // person, so explain instead of silently ignoring it.
  const showPending =
    pendingCode && pendingCode.toUpperCase().replace(/[^A-Z0-9]/g, "") !== crew.invite_code;

  return (
    <>
      {showPending && (
        <div className="crew-banner crew-banner-top" role="status">
          <span>
            {t("pendingInvite")} <strong>{crew.name}</strong>. {t("pendingInviteAction")}
          </span>
          <button
            type="button"
            onClick={() => {
              clearCodeFromLink();
              setPendingCode("");
            }}
          >
            {t("dismiss")}
          </button>
        </div>
      )}
      {children}
    </>
  );
}
