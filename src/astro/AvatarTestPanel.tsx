import { useLang } from "../auth/i18n";
import { SHELLY_ACTIONS, SHELLY_STATES } from "../shelly/types";
import { Panel } from "../ui/Panel";
import { setAvatarPreview, useAvatarPreview, type AvatarPreview } from "./preview";
import "./astro.css";

/** Settings > Dev tools: jump to Home with the avatar in any mood or action. */
export function AvatarTestPanel({ onPick }: { onPick: () => void }) {
  const { t } = useLang();
  const preview = useAvatarPreview();

  const button = (label: string, value: AvatarPreview) => {
    const on = value === null ? preview === null : preview?.kind === value.kind && preview.id === value.id;
    return (
      <button
        key={label}
        type="button"
        className={`avatar-test-btn${on ? " on" : ""}`}
        aria-pressed={on}
        onClick={() => {
          setAvatarPreview(value);
          if (value) onPick();
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <Panel tone="lav" title={t("avatarTestTitle")}>
      <p className="avatar-test-hint">{t("avatarTestHint")}</p>
      <div className="avatar-test-grid">{button(t("avatarTestLive"), null)}</div>
      <h3 className="avatar-test-head">{t("avatarTestMoods")}</h3>
      <div className="avatar-test-grid">
        {SHELLY_STATES.map((s) => button(s.name, { kind: "state", id: s.id }))}
      </div>
      <h3 className="avatar-test-head">{t("avatarTestActions")}</h3>
      <div className="avatar-test-grid">
        {SHELLY_ACTIONS.map((a) => button(a.name, { kind: "action", id: a.id }))}
      </div>
    </Panel>
  );
}
