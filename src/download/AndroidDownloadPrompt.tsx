import { isTauri } from "@tauri-apps/api/core";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useLang } from "../auth/i18n";
import { AndroidDownloadLink, AndroidGlyph } from "./AndroidDownloadLink";
import {
  ANDROID_RELEASES_URL,
  dismiss,
  isDismissed,
  shouldShowAndroidPrompt,
} from "./androidPrompt";
import "./download.css";

/**
 * Web-only pop-up inviting people to install the Android app. Lives outside
 * <AuthGate> in main.tsx so it shows whether or not you're logged in. Once
 * closed, the login page keeps a small download pill bottom right; logged in,
 * Home shows one under the status chips instead (see App.tsx).
 */
export function AndroidDownloadPrompt() {
  const { t } = useLang();
  const { user } = useAuth();
  const inTauri = isTauri();
  const [open, setOpen] = useState(() =>
    shouldShowAndroidPrompt({ inTauri, dismissed: isDismissed() }),
  );
  const titleId = useId();
  const primaryRef = useRef<HTMLAnchorElement>(null);

  const close = useCallback(() => {
    dismiss();
    setOpen(false);
  }, []);

  // A dialog has to be escapable, take focus, and not let the page scroll
  // behind it.
  useEffect(() => {
    if (!open) return;
    const lastFocus = document.activeElement as HTMLElement | null;
    primaryRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      lastFocus?.focus();
    };
  }, [open, close]);

  if (inTauri) return null;
  if (!open) return user ? null : <AndroidDownloadLink className="dl-fab" />;

  return (
    <div
      className="dl-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dl-card">
        <span className="dl-glyph">
          <AndroidGlyph />
        </span>
        <h2 id={titleId} className="dl-title">
          {t("androidPromptTitle")}
        </h2>
        <a
          ref={primaryRef}
          className="auth-submit dl-download"
          href={ANDROID_RELEASES_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
        >
          {t("androidPromptDownload")}
        </a>
        <button type="button" className="auth-link dl-later" onClick={close}>
          {t("androidPromptLater")}
        </button>
      </div>
    </div>
  );
}
