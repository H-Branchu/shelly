import { useState } from "react";
import { useLang } from "../auth/i18n";
import { FestivalMap } from "./FestivalMap";
import "./map.css";

/**
 * Rendered outside <AuthGate> so festival-goers with no account or no signal
 * can still open the offline map of water stations and medical tents.
 */
export function OfflineMapModal() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="fmap-offline-fab"
        onClick={() => setOpen(true)}
      >
        🗺️ {t("mapOpenOffline")}
      </button>

      {open && (
        <div
          className="fmap-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t("mapTitle")}
        >
          <div className="fmap-modal-sheet">
            <div className="fmap-modal-topbar">
              <button
                type="button"
                className="fmap-modal-close"
                onClick={() => setOpen(false)}
              >
                ✕ {t("mapClose")}
              </button>
            </div>
            <FestivalMap showFriends={false} />
          </div>
        </div>
      )}
    </>
  );
}
