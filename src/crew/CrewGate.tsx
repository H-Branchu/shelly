import { useState, type ReactNode } from "react";
import { useLang } from "../auth/i18n";
import { useCrew } from "./CrewContext";
import { CrewPage } from "./CrewPage";
import { CrewSetup } from "./CrewSetup";
import { clearCodeFromLink, codeFromLink } from "./invite";
import "./crew.css";

type View = "home" | "crew";

/**
 * After login: if you're not in a crew yet, shows the create/join screen
 * (an invite link pre-fills the code, even if you had to log in first).
 * Once you're in one, shows the app with a Home / My crew switch.
 */
export function CrewGate({ children }: { children: ReactNode }) {
  const { crew, loaded } = useCrew();
  const { t } = useLang();
  const [view, setView] = useState<View>("home");
  const [pendingCode, setPendingCode] = useState(codeFromLink);

  if (!loaded) {
    return (
      <main className="auth">
        <div className="auth-shell auth-loading" aria-label={t("loadingCrew")}>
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
      <nav className="crew-nav">
        <button
          type="button"
          className={view === "home" ? "active" : ""}
          onClick={() => setView("home")}
        >
          {t("navHome")}
        </button>
        <button
          type="button"
          className={view === "crew" ? "active" : ""}
          onClick={() => setView("crew")}
        >
          {t("navCrew")} · {crew.members.length}
        </button>
      </nav>
      {showPending && (
        <div className="crew-banner" role="status">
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
      {view === "crew" ? <CrewPage /> : children}
    </>
  );
}
