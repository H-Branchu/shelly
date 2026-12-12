import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useLang } from "../auth/i18n";
import { FestivalMap } from "./FestivalMap";
import { CloseIcon } from "./MapBuildings";
import "./map.css";

/**
 * Rendered outside <AuthGate> so festival-goers with no account or no signal
 * can still open the offline map of water stations and medical tents.
 *
 * Inside the app the map is a tab, so this entry point only exists while
 * logged out (otherwise it would be a second, redundant way in).
 */
export function OfflineMapModal() {
  const { t } = useLang();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  // A dialog has to be escapable, keep focus on itself, and not let the page
  // scroll behind it.
  useEffect(() => {
    if (!open) return;
    lastFocusRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      lastFocusRef.current?.focus();
    };
  }, [open]);

  if (user) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          className="fmap-offline-fab"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
        >
          <span className="fmap-ico" aria-hidden="true">🗺️</span>
          <span>{t("mapOpenOffline")}</span>
        </button>
      )}

      {open && (
        <div
          className="fmap-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="fmap-modal-sheet">
            <div className="fmap-modal-topbar">
              <span id={titleId} className="fmap-modal-title">
                {t("mapTitle")}
              </span>
              <button
                ref={closeRef}
                type="button"
                className="fmap-modal-close"
                onClick={() => setOpen(false)}
              >
                <span className="fmap-ico" aria-hidden="true">
                  <CloseIcon size={15} />
                </span>
                <span>{t("mapClose")}</span>
              </button>
            </div>
            <FestivalMap showFriends={false} />
          </div>
        </div>
      )}
    </>
  );
}
