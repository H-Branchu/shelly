import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./theme.css";
import { AuthGate } from "./auth/AuthGate";
import { AuthProvider } from "./auth/AuthContext";
import { CrewProvider } from "./crew/CrewContext";
import { CrewLocationProvider } from "./crew/CrewLocationContext";
import { CrewGate } from "./crew/CrewGate";
import { OfflineMapModal } from "./map/OfflineMapModal";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AuthProvider>
      <CrewLocationProvider>
        <AuthGate>
          <CrewProvider>
            <CrewGate>
              <App />
            </CrewGate>
          </CrewProvider>
        </AuthGate>
        {/* Outside AuthGate on purpose: water and medical must open with no
            account and no signal. */}
        <OfflineMapModal />
      </CrewLocationProvider>
    </AuthProvider>
  </React.StrictMode>,
);
