import { useState } from "react";
import type { GodBulk, GodOverride, GodPurchase } from "../api";
import { useLang } from "../auth/i18n";
import { BUY, PRESETS, STAT_FIELDS, UNITS_PER_DRINK, VITAL_FIELDS, type Preset } from "./godConfig";
import { PLACES } from "./placement";

type Props = {
  count: number;
  names: string[];
  purchases: GodPurchase[];
  onBulk: (body: Omit<GodBulk, "user_ids">) => void;
  /** Reset the selection and set them up as this preset: stats, drinks and places. */
  onPreset: (preset: Preset) => void;
  /** Give each selected person a different preset, so every astronaut state is on screen at once. */
  onShowcase: () => void;
  /** Put the selection at a spot (spread out a little so nobody stacks). */
  onPlace: (lat: number, lon: number) => void;
  onDeletePurchase: (id: number) => void;
};

/** What to do to the people picked on the left. Everything here acts on the selection. */
export function GodActions({ count, names, purchases, onBulk, onPreset, onShowcase, onPlace, onDeletePurchase }: Props) {
  const { t, lang } = useLang();
  const [placeId, setPlaceId] = useState(PLACES[0]?.id ?? "");
  const [fields, setFields] = useState<Record<string, string>>({});
  const none = count === 0;

  function formOverride(): GodOverride {
    const out: Record<string, number | boolean> = {};
    for (const f of [...STAT_FIELDS, ...VITAL_FIELDS]) {
      const raw = fields[f.key];
      if (raw === undefined || raw === "") continue;
      if ("bool" in f && f.bool) out[f.key] = raw === "yes";
      else if (Number.isFinite(Number(raw)) && Number(raw) >= 0) out[f.key] = Number(raw);
    }
    // Units follow the number of drinks, like they do when a drink is bought.
    if (typeof out.alcoholic_drinks === "number") {
      out.alcohol_units = Math.round(out.alcoholic_drinks * UNITS_PER_DRINK * 10) / 10;
    }
    return out as GodOverride;
  }

  const filled = Object.keys(formOverride()).length;
  const set = (key: string, value: string) => setFields((prev) => ({ ...prev, [key]: value }));

  return (
    <aside className="god-pane god-actions" aria-label={t("godActions")}>
      <header className="god-pane-head">
        <h2>{t("godActions")}</h2>
      </header>

      <div className={`god-target${none ? " god-target-none" : ""}`} role="status">
        {none ? (
          t("godNeedPick")
        ) : (
          <>
            <strong>
              {count} {t("godSelected")}
            </strong>
            <span>
              {names.slice(0, 4).join(", ")}
              {names.length > 4 ? ` +${names.length - 4}` : ""}
            </span>
          </>
        )}
      </div>

      <div className="god-sections" aria-disabled={none}>
        <Section title={t("godPresetsTitle")} hint={t("godPresetsHint")}>
          <div className="god-scenarios">
            {PRESETS.map((pr) => (
              <button key={pr.id} type="button" disabled={none} onClick={() => onPreset(pr)}>
                <strong>{t(pr.label)}</strong>
                <small>{t(pr.hint)}</small>
              </button>
            ))}
          </div>
          <div className="god-row">
            <button type="button" className="god-primary" disabled={none} onClick={onShowcase}>
              {t("godShowcase")}
            </button>
          </div>
        </Section>

        <Section title={t("godPlaceTitle")} hint={t("godPlaceHint")}>
          <div className="god-row">
            <select value={placeId} onChange={(e) => setPlaceId(e.currentTarget.value)} aria-label={t("godPlaceTitle")}>
              {PLACES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label[lang]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="god-primary"
              disabled={none}
              onClick={() => {
                const place = PLACES.find((p) => p.id === placeId);
                if (place) onPlace(place.lat, place.lon);
              }}
            >
              {t("godSendThere")}
            </button>
          </div>
        </Section>

        <Section title={t("godBuyTitle")}>
          <div className="god-buy">
            {BUY.map((b) => (
              <button key={b.kind} type="button" disabled={none} onClick={() => onBulk({ purchase: { kind: b.kind } })}>
                + {t(b.label)}
              </button>
            ))}
          </div>
        </Section>

        <Section title={t("godSetValues")} hint={t("godSetValuesHint")}>
          <div className="god-fields">
            {STAT_FIELDS.map((f) => (
              <NumInput key={f.key} label={t(f.label)} step={f.step} value={fields[f.key] ?? ""} onChange={(v) => set(f.key, v)} />
            ))}
          </div>
          <details className="god-more">
            <summary>{t("godShellyVitals")}</summary>
            <div className="god-fields">
              {VITAL_FIELDS.map((f) =>
                f.bool ? (
                  <label key={f.key} className="god-field">
                    <span>{t(f.label)}</span>
                    <select value={fields[f.key] ?? ""} onChange={(e) => set(f.key, e.currentTarget.value)}>
                      <option value="">{t("godKeep")}</option>
                      <option value="yes">{t("godYes")}</option>
                      <option value="no">{t("godNo")}</option>
                    </select>
                  </label>
                ) : (
                  <NumInput key={f.key} label={t(f.label)} step={f.step} value={fields[f.key] ?? ""} onChange={(v) => set(f.key, v)} />
                ),
              )}
            </div>
          </details>
          <div className="god-row">
            <button
              type="button"
              className="god-primary"
              disabled={none || filled === 0}
              onClick={() => {
                onBulk({ override: formOverride() });
                setFields({});
              }}
            >
              {t("godApply")}
              {filled > 0 ? ` (${filled})` : ""}
            </button>
            <button type="button" disabled={filled === 0} onClick={() => setFields({})}>
              {t("godResetForm")}
            </button>
          </div>
        </Section>

        <Section title={t("godUndoTitle")}>
          <div className="god-row">
            <button type="button" disabled={none} onClick={() => onBulk({ clear_override: true })}>
              {t("godClearPins")}
            </button>
            <button
              type="button"
              className="god-danger"
              disabled={none}
              onClick={() => {
                if (window.confirm(t("godConfirmDeletePurchases"))) onBulk({ delete_purchases: true });
              }}
            >
              {t("godDeleteAllPurchases")}
            </button>
          </div>
        </Section>
      </div>

      <Section title={`${t("godPurchasesTitle")} (${purchases.length})`} collapsible>
        {purchases.length === 0 ? (
          <p className="god-empty">{t("godNoPurchases")}</p>
        ) : (
          <ul className="god-purchases">
            {purchases.slice(0, 30).map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{p.username}</strong> · {p.kind}
                  {p.amount_ml ? ` ${p.amount_ml}ml` : ""} ·{" "}
                  <em>{p.delivered ? t("godPlayed") : t("godQueued")}</em>
                </span>
                <button type="button" aria-label={t("godDelete")} onClick={() => onDeletePurchase(p.id)}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </aside>
  );
}

function Section({
  title,
  hint,
  collapsible,
  children,
}: {
  title: string;
  hint?: string;
  collapsible?: boolean;
  children: React.ReactNode;
}) {
  if (collapsible) {
    return (
      <details className="god-section god-section-fold">
        <summary>{title}</summary>
        {children}
      </details>
    );
  }
  return (
    <section className="god-section">
      <h3>{title}</h3>
      {hint && <p className="god-hint">{hint}</p>}
      {children}
    </section>
  );
}

function NumInput({
  label,
  value,
  step = 1,
  onChange,
}: {
  label: string;
  value: string;
  step?: number;
  onChange: (v: string) => void;
}) {
  const { t } = useLang();
  return (
    <label className="god-field">
      <span>{label}</span>
      <input
        type="number"
        min={0}
        step={step}
        placeholder={t("godKeep")}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
    </label>
  );
}
