import { useState, type ReactNode } from "react";
import { useLang } from "../auth/i18n";
import { useCrew } from "./CrewContext";
import { CrewPage } from "./CrewPage";
import { CrewSetup } from "./CrewSetup";
import "./crew.css";

type View = "home" | "crew";

/**
 * After login: if you're not in a crew yet, shows the create/join screen.
 * Once you're in one, shows the app with a Home / My crew switch.
 */
export function CrewGate({ children }: { children: ReactNode }) {
  const { crew, loaded } = useCrew();
  const { t } = useLang();
  const [view, setView] = useState<View>("home");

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
      {view === "crew" ? <CrewPage /> : children}
    </>
  );
}
