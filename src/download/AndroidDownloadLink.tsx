import { useLang } from "../auth/i18n";
import { ANDROID_RELEASES_URL } from "./androidPrompt";
import "./download.css";

export function AndroidGlyph({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        fill="currentColor"
        d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.66-.38l-1.86 3.22a11.4 11.4 0 0 0-9.84 0L5.22 5.92a.38.38 0 0 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z"
      />
    </svg>
  );
}

/**
 * The small "Get the app" pill that stays on screen once the pop-up is closed:
 * bottom right on the login page (`dl-fab`), under the status chips on Home
 * (`dl-corner`). Callers decide when to show it (web only, never in Tauri).
 */
export function AndroidDownloadLink({ className }: { className: string }) {
  const { t } = useLang();
  return (
    <a
      className={`dl-pill ${className}`}
      href={ANDROID_RELEASES_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("androidPromptDownload")}
    >
      <AndroidGlyph size={16} />
      <span>{t("androidGetApp")}</span>
    </a>
  );
}
