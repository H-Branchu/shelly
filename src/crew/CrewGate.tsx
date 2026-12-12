import { ShellMark } from "../ui/icons";
import { useState, type ReactNode } from "react";
import { useLang } from "../auth/i18n";
import { useCrew } from "./CrewContext";
import { clearCodeFromLink, codeFromLink } from "./invite";
import "./crew.css";

/**
 * After login: waits for the crew to load, and shows the "already in a crew" invite
 * banner. The Home / My crew / Settings tabs, and the create/join screen for people
 * without a crew (an invite link pre-fills the code), live in App.
 */
export function CrewGate({ children }: { children: ReactNode }) {
  const { crew, loaded } = useCrew();
  const { t } = useLang();
  const [pendingCode, setPendingCode] = useState(codeFromLink);

  if (!loaded) {
    return (
      <main className="auth">
        <div className="auth-shell auth-loading" role="status" aria-label={t("loadingCrew")}>
          <ShellMark size={44} />
        </div>
      </main>
    );
  }

  // No crew yet: App shows the create/join screen inside the tab bar, so Settings
  // (log out, language, delete account) stays reachable.
  if (!crew) return <>{children}</>;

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
