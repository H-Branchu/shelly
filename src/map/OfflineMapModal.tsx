import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "../auth/AuthContext";
import { useLang } from "../auth/i18n";
import { FestivalMap } from "./FestivalMap";
import { CloseIcon } from "./MapBuildings";
import "./map.css";

type OfflineMapState = {
  open: boolean;
  openMap: () => void;
  closeMap: () => void;
};

const OfflineMapContext = createContext<OfflineMapState | null>(null);

/**
 * Owns the open state so the trigger (inside <AuthGate>, on the login page)
 * and the dialog (outside <AuthGate>, in main.tsx) can live apart. The dialog
 * has to stay outside <AuthGate>: water and medical must open with no account.
 */
export function OfflineMapProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openMap = useCallback(() => setOpen(true), []);
  const closeMap = useCallback(() => setOpen(false), []);
  const value = useMemo(
    () => ({ open, openMap, closeMap }),
    [open, openMap, closeMap],
  );
  return (
    <OfflineMapContext.Provider value={value}>
      {children}
    </OfflineMapContext.Provider>
  );
}

function useOfflineMap(): OfflineMapState {
  const ctx = useContext(OfflineMapContext);
  if (!ctx) throw new Error("Offline map must be used inside <OfflineMapProvider>");
  return ctx;
}

/**
 * In-flow link on the login card, above the login/signup tabs. Deliberately
 * not a floating action button: on a 360x800 phone a fixed pill covered the
 * demo-login row, which is why the entry point disappeared in the first place.
 */
export function OfflineMapTrigger() {
  const { openMap } = useOfflineMap();
  const { t } = useLang();
  return (
    <p className="auth-offline-map">
      <button
        type="button"
        className="auth-link"
        onClick={openMap}
        aria-haspopup="dialog"
      >
        <span className="fmap-ico" aria-hidden="true">🗺️</span>
        <span>{t("mapOpenOffline")}</span>
      </button>
    </p>
  );
}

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
  const { open, closeMap } = useOfflineMap();
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  // Logging in swaps the login page for the app; never leave the dialog on top.
  useEffect(() => {
    if (user && open) closeMap();
  }, [user, open, closeMap]);

  // A dialog has to be escapable, keep focus on itself, and not let the page
  // scroll behind it.
  useEffect(() => {
    if (!open) return;
    lastFocusRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMap();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      lastFocusRef.current?.focus();
    };
  }, [open, closeMap]);

  if (user || !open) return null;

  return (
    <div
      className="fmap-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeMap();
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
            onClick={closeMap}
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
  );
}
