import { isTauri } from "@tauri-apps/api/core";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLang } from "../auth/i18n";
import {
  ANDROID_RELEASES_URL,
  dismiss,
  isDismissed,
  shouldShowAndroidPrompt,
} from "./androidPrompt";
import "./download.css";

function AndroidGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
      <path
        fill="currentColor"
        d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.66-.38l-1.86 3.22a11.4 11.4 0 0 0-9.84 0L5.22 5.92a.38.38 0 0 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z"
      />
    </svg>
  );
}

/**
 * Web-only pop-up inviting people to install the Android app. Lives outside
 * <AuthGate> in main.tsx so it shows whether or not you're logged in.
 */
export function AndroidDownloadPrompt() {
  const { t } = useLang();
  const [open, setOpen] = useState(() =>
    shouldShowAndroidPrompt({ inTauri: isTauri(), dismissed: isDismissed() }),
  );
  const titleId = useId();
  const bodyId = useId();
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

  if (!open) return null;

  return (
    <div
      className="dl-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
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
        <p id={bodyId} className="dl-body">
          {t("androidPromptBody")}
        </p>
        <div className="dl-actions">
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
    </div>
  );
}
