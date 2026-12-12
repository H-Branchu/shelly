import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./theme.css";
import { AuthGate } from "./auth/AuthGate";
import { AuthProvider } from "./auth/AuthContext";
import { CrewProvider } from "./crew/CrewContext";
import { CrewGate } from "./crew/CrewGate";
import { OfflineMapModal } from "./map/OfflineMapModal";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AuthProvider>
      <AuthGate>
        <CrewProvider>
          <CrewGate>
            <App />
          </CrewGate>
        </CrewProvider>
      </AuthGate>
      <OfflineMapModal />
    </AuthProvider>
  </React.StrictMode>,
);
