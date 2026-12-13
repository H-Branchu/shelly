import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./theme.css";
import { AuthGate } from "./auth/AuthGate";
import { AuthProvider } from "./auth/AuthContext";
import { CrewProvider } from "./crew/CrewContext";
import { CrewLocationProvider } from "./crew/CrewLocationContext";
import { CrewGate } from "./crew/CrewGate";
import { AndroidDownloadPrompt } from "./download/AndroidDownloadPrompt";
import { GodPage } from "./god/GodPage";
import { GodSync } from "./god/GodSync";
import { isGodRoute } from "./god/route";
import { OfflineMapModal, OfflineMapProvider } from "./map/OfflineMapModal";
import { PermissionsProvider } from "./permissions/PermissionsContext";
import { PermissionsGate } from "./permissions/PermissionsGate";
import { StatsAutoSync } from "./stats/StatsAutoSync";

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);

if (isGodRoute(window.location)) {
  // The demo control panel: no user account, just the operator's secret key.
  root.render(
    <React.StrictMode>
      <GodPage />
    </React.StrictMode>,
  );
} else {
  root.render(
    <React.StrictMode>
      <AuthProvider>
        {/* Silent on phones: the panel's pins and purchases, never a screen. */}
        <GodSync />
        <CrewLocationProvider>
          <OfflineMapProvider>
            <AuthGate>
              <PermissionsProvider>
                <PermissionsGate>
                  <StatsAutoSync />
                  <CrewProvider>
                    <CrewGate>
                      <App />
                    </CrewGate>
                  </CrewProvider>
                </PermissionsGate>
              </PermissionsProvider>
            </AuthGate>
            {/* Outside AuthGate on purpose: water and medical must open with no
                account and no signal. Its trigger lives on the login card so it
                can never cover the login form. */}
            <OfflineMapModal />
          </OfflineMapProvider>
          {/* Outside AuthGate too: the web nudge to install the Android app
              shows logged in or out (never inside the Tauri app). */}
          <AndroidDownloadPrompt />
        </CrewLocationProvider>
      </AuthProvider>
    </React.StrictMode>,
  );
}
