import type { ReactNode } from "react";
import { useLang } from "../auth/i18n";
import { NorthArrowIcon, ResetViewIcon, ZoomInIcon, ZoomOutIcon } from "./MapBuildings";

type Props = {
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  /** Extra buttons under the standard ones (e.g. "centre on me"). */
  children?: ReactNode;
};

/** The north marker and zoom buttons drawn over a map; shared by every map in the app. */
export function MapControls({ canZoomIn, canZoomOut, onZoomIn, onZoomOut, onReset, children }: Props) {
  const { t } = useLang();
  return (
    <>
      <div className="fmap-north" aria-hidden="true">
        <NorthArrowIcon size={13} />
        <span>N</span>
      </div>

      <div className="fmap-zoom-controls">
        <button type="button" aria-label={t("mapZoomIn")} disabled={!canZoomIn} onClick={onZoomIn}>
          <ZoomInIcon size={18} />
        </button>
        <button type="button" aria-label={t("mapZoomOut")} disabled={!canZoomOut} onClick={onZoomOut}>
          <ZoomOutIcon size={18} />
        </button>
        <button type="button" aria-label={t("mapResetView")} onClick={onReset}>
          <ResetViewIcon size={17} />
        </button>
        {children}
      </div>
    </>
  );
}
