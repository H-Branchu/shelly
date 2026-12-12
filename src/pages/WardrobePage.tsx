import type { ReactNode } from "react";
import { AstroStage } from "../astro/AstroStage";
import { useLang, type StringKey } from "../auth/i18n";
import { setOutfit, useOutfit } from "../shelly/outfit";
import { GLASSES_OPTIONS, HAT_OPTIONS, type ShellyBaseState } from "../shelly/types";
import { ShellyGlasses, ShellyHat } from "../shelly/Wardrobe";
import "./WardrobePage.css";

type Props = {
  onBack: () => void;
  /** Shelly's mood right now, so the preview shows how he really is. */
  state: ShellyBaseState;
};

/** The item itself, drawn from the same artwork the astronaut wears. */
function Render({ children, viewBox }: { children: ReactNode; viewBox: string }) {
  return (
    <svg className="wd-render" viewBox={viewBox} aria-hidden="true">
      {children}
    </svg>
  );
}

function Item({
  label,
  active,
  onPick,
  children,
}: {
  label: string;
  active: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`wd-item${active ? " is-on" : ""}`} aria-pressed={active} onClick={onPick}>
      <span className="wd-tile">{children}</span>
      <span className="wd-name">{label}</span>
    </button>
  );
}

/** Pick Shelly's clothes. The preview updates at once and the choice is saved. */
export function WardrobePage({ onBack, state }: Props) {
  const { t } = useLang();
  const outfit = useOutfit();

  return (
    <div className="wd-page">
      <header className="wd-head">
        <button type="button" className="wd-back" onClick={onBack}>
          ← {t("wardrobeBack")}
        </button>
        <h1>{t("wardrobeTitle")}</h1>
      </header>

      <div className="wd-preview">
        <AstroStage fill state={state} wardrobe={outfit} />
      </div>

      <p className="wd-hint">{t("wardrobeHint")}</p>

      <section aria-label={t("wardrobeHats")}>
        <h2>{t("wardrobeHats")}</h2>
        <div className="wd-grid">
          {HAT_OPTIONS.map((o) => (
            <Item
              key={o.id}
              label={o.id === "none" ? t("wardrobeNone") : t(`wardrobeHat_${o.id}` as StringKey)}
              active={outfit.hat === o.id}
              onPick={() => setOutfit({ ...outfit, hat: o.id })}
            >
              {o.id === "none" ? (
                <span className="wd-empty">∅</span>
              ) : (
                <Render viewBox="74 0 184 100">
                  <ShellyHat hat={o.id} />
                </Render>
              )}
            </Item>
          ))}
        </div>
      </section>

      <section aria-label={t("wardrobeGlasses")}>
        <h2>{t("wardrobeGlasses")}</h2>
        <div className="wd-grid">
          {GLASSES_OPTIONS.map((o) => (
            <Item
              key={o.id}
              label={o.id === "none" ? t("wardrobeNone") : t(`wardrobeGlasses_${o.id}` as StringKey)}
              active={outfit.glasses === o.id}
              onPick={() => setOutfit({ ...outfit, glasses: o.id })}
            >
              {o.id === "none" ? (
                <span className="wd-empty">∅</span>
              ) : (
                <Render viewBox={o.id === "monocle" ? "150 108 90 90" : "94 106 136 64"}>
                  <ShellyGlasses glasses={o.id} />
                </Render>
              )}
            </Item>
          ))}
        </div>
      </section>
    </div>
  );
}
