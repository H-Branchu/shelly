import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ApiError,
  godApi,
  NetworkError,
  type GodBulk,
  type GodOverride,
  type GodPurchase,
  type GodPurchaseKind,
  type GodUser,
} from "../api";
import { useLang, type StringKey } from "../auth/i18n";
import { Panel } from "../ui/Panel";
import { GodMap } from "./GodMap";
import "../stats/stats.css";
import "./god.css";

const KEY_STORAGE = "shellyGodKey"; // sessionStorage, not localStorage: closing the tab forgets it
const POLL_MS = 3_000;

const BUY: { kind: GodPurchaseKind; label: StringKey }[] = [
  { kind: "water", label: "godWater" },
  { kind: "food", label: "godFood" },
  { kind: "energy", label: "godEnergy" },
  { kind: "alcohol", label: "godAlcohol" },
];

type VitalField = { key: keyof GodOverride; label: StringKey; step?: number; bool?: boolean };

const VITAL_FIELDS: VitalField[] = [
  { key: "uv_index", label: "godFieldUv", step: 0.5 },
  { key: "uv_exposure_minutes", label: "godFieldSun" },
  { key: "in_shade", label: "godFieldShade", bool: true },
  { key: "water_purchases", label: "godFieldWaters" },
  { key: "minutes_since_last_water", label: "godFieldSinceWater" },
  { key: "food_recent", label: "godFieldFood" },
  { key: "crew_split_minutes", label: "godFieldCrewApart" },
];

const SHIFTS = [
  { label: "-1h", ms: -3_600_000 },
  { label: "+1h", ms: 3_600_000 },
  { label: "+6h", ms: 6 * 3_600_000 },
  { label: "+12h", ms: 12 * 3_600_000 },
];

// One click to put Shelly in a state. Values follow src/shelly/avatarEngine.ts.
const SCENARIOS: { id: string; label: StringKey; hint: StringKey; pins: GodOverride }[] = [
  {
    id: "thriving",
    label: "godScThriving",
    hint: "godScThrivingHint",
    pins: {
      uv_index: 3,
      uv_exposure_minutes: 0,
      in_shade: true,
      water_purchases: 3,
      minutes_since_last_water: 10,
      food_recent: 0,
      crew_split_minutes: 0,
    },
  },
  {
    id: "sunburnt",
    label: "godScSunburnt",
    hint: "godScSunburntHint",
    pins: { uv_index: 9, uv_exposure_minutes: 60, in_shade: false },
  },
  {
    id: "dehydrated",
    label: "godScDehydrated",
    hint: "godScDehydratedHint",
    pins: { water_purchases: 0, minutes_since_last_water: 120 },
  },
  { id: "crew", label: "godScCrew", hint: "godScCrewHint", pins: { crew_split_minutes: 45 } },
  { id: "stuffed", label: "godScStuffed", hint: "godScStuffedHint", pins: { food_recent: 3 } },
];

function errorKey(err: unknown): StringKey {
  if (err instanceof NetworkError) return "godNetwork";
  if (err instanceof ApiError) {
    if (err.status === 404) return "godDisabled";
    if (err.status === 429) return "godTooMany";
    if (err.status === 401) return "godWrongKey";
  }
  return "errGeneric";
}

/** The demo / judging control panel. Standalone: no user account, only the key. */
export function GodPage() {
  const { t, lang, setLang } = useLang();
  const [key, setKey] = useState(() => sessionStorage.getItem(KEY_STORAGE) ?? "");
  const [draft, setDraft] = useState("");
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [users, setUsers] = useState<GodUser[]>([]);
  const [purchases, setPurchases] = useState<GodPurchase[]>([]);
  const [offsetMs, setOffsetMs] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [view, setView] = useState<"table" | "map">("table");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [setTo, setSetTo] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    async (k: string) => {
      try {
        const [u, p, c] = await Promise.all([godApi.users(k), godApi.purchases(k), godApi.clock(k)]);
        setUsers(u);
        setPurchases(p);
        setOffsetMs(c.offset_ms);
        setAuthed(true);
        setError(null);
      } catch (err) {
        const next = errorKey(err);
        setError(next);
        if (next === "godWrongKey" || next === "godDisabled") {
          setAuthed(false);
          sessionStorage.removeItem(KEY_STORAGE);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!key) return;
    void load(key);
    const id = window.setInterval(() => {
      void load(key);
      setNow(Date.now());
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [key, load]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 2_500);
    return () => window.clearTimeout(id);
  }, [notice]);

  async function run(action: () => Promise<unknown>, done: StringKey = "godApplied") {
    try {
      await action();
      await load(key);
      setNotice(t(done));
    } catch (err) {
      setError(errorKey(err));
    }
  }

  /** Runs a bulk action on the current selection (buttons are disabled when it is empty). */
  const onSelection = (body: Omit<GodBulk, "user_ids">, done?: StringKey) =>
    void run(() => godApi.bulk(key, { user_ids: ids, ...body }), done);

  const ids = useMemo(() => [...selected], [selected]);
  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function unlock(e: React.FormEvent) {
    e.preventDefault();
    const k = draft.trim();
    if (!k) return;
    sessionStorage.setItem(KEY_STORAGE, k);
    setKey(k);
  }

  function lock() {
    sessionStorage.removeItem(KEY_STORAGE);
    setKey("");
    setAuthed(false);
    setUsers([]);
  }

  function vitalsOverride(): GodOverride {
    const out: Record<string, number | boolean> = {};
    for (const f of VITAL_FIELDS) {
      const raw = fields[f.key];
      if (raw === undefined || raw === "") continue;
      if (f.bool) out[f.key] = raw === "yes";
      else if (Number.isFinite(Number(raw))) out[f.key] = Number(raw);
    }
    return out as GodOverride;
  }

  if (!authed) {
    return (
      <main className="home god">
        <h1 className="page-title">{t("godTitle")}</h1>
        <Panel tone="lav" title={t("godTitle")}>
          <form className="god-key" onSubmit={unlock}>
            <p className="muted">{t("godKeyPrompt")}</p>
            <input
              type="password"
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.currentTarget.value)}
              placeholder={t("godKeyPlaceholder")}
              aria-label={t("godKeyPlaceholder")}
            />
            <button type="submit">{t("godUnlock")}</button>
          </form>
          {error && (
            <p className="auth-error" role="alert">
              {t(error)}
            </p>
          )}
        </Panel>
      </main>
    );
  }

  const festivalTime = new Date(now + offsetMs);
  const none = ids.length === 0;
  const fineTuneCount = Object.keys(vitalsOverride()).length;

  return (
    <main className="home god">
      <div className="god-top">
        <h1 className="page-title">{t("godTitle")}</h1>
        <span className="god-top-actions">
          <button type="button" onClick={() => setLang(lang === "en" ? "ro" : "en")}>
            {lang === "en" ? "RO" : "EN"}
          </button>
          <button type="button" onClick={() => void load(key)}>
            {t("godRefresh")}
          </button>
          <button type="button" onClick={lock}>
            {t("godLock")}
          </button>
        </span>
      </div>

      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}

      <Panel tone="sun" title={t("godClockTitle")}>
        <p className="god-clock">
          <strong>{festivalTime.toLocaleString()}</strong>
          {offsetMs !== 0 ? (
            <span className="god-clock-tag god-clock-fake">
              {t("godClockShifted")} {offsetMs > 0 ? "+" : ""}
              {(offsetMs / 3_600_000).toFixed(1)}h
            </span>
          ) : (
            <span className="god-clock-tag">{t("godClockIsReal")}</span>
          )}
        </p>
        <div className="btn-row">
          <span className="god-row-label">{t("godClockSkip")}</span>
          {SHIFTS.map((sh) => (
            <button
              key={sh.label}
              type="button"
              onClick={() => void run(() => godApi.setClock(key, { offset_ms: offsetMs + sh.ms }))}
            >
              {sh.label}
            </button>
          ))}
          <button
            type="button"
            disabled={offsetMs === 0}
            onClick={() => void run(() => godApi.setClock(key, { offset_ms: 0 }))}
          >
            {t("godClockReal")}
          </button>
        </div>
        <details className="god-more">
          <summary>{t("godClockJump")}</summary>
          <div className="btn-row">
            <input
              type="datetime-local"
              value={setTo}
              onChange={(e) => setSetTo(e.currentTarget.value)}
              aria-label={t("godClockJump")}
            />
            <button
              type="button"
              disabled={!setTo}
              onClick={() => void run(() => godApi.setClock(key, { set_to: new Date(setTo).toISOString() }))}
            >
              {t("godClockSet")}
            </button>
          </div>
        </details>
      </Panel>

      <div className="god-selbar" role="status">
        <span className="god-selcount">
          <strong>{selected.size}</strong> / {users.length} {t("godSelected")}
        </span>
        <span className="god-selbar-actions">
          <button type="button" onClick={() => setSelected(new Set(users.map((u) => u.user_id)))}>
            {t("godSelectAll")}
          </button>
          <button type="button" disabled={none} onClick={() => setSelected(new Set())}>
            {t("godSelectNone")}
          </button>
        </span>
        {notice && (
          <span className="god-toast" aria-live="polite">
            ✓ {notice}
          </span>
        )}
      </div>

      <Panel
        tone="peach"
        title={`1 · ${t("godStepPick")}`}
        action={
          <span className="god-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={view === "table"} onClick={() => setView("table")}>
              {t("godTabTable")}
            </button>
            <button type="button" role="tab" aria-selected={view === "map"} onClick={() => setView("map")}>
              {t("godTabMap")}
            </button>
          </span>
        }
      >
        {view === "table" ? (
          users.length === 0 ? (
            <p className="muted">{t("godNoUsers")}</p>
          ) : (
            <>
              <p className="muted">{t("godPickHint")}</p>
              <ul className="god-users">
                {users.map((u) => (
                  <UserCard
                    key={u.user_id}
                    user={u}
                    checked={selected.has(u.user_id)}
                    onToggle={() => toggle(u.user_id)}
                    onSet={(o) => void run(() => godApi.setOverride(key, u.user_id, o))}
                    onClear={() => void run(() => godApi.clearOverride(key, u.user_id))}
                    onBuy={(kind) => void run(() => godApi.buy(key, u.user_id, kind))}
                    t={t}
                  />
                ))}
              </ul>
            </>
          )
        ) : (
          <>
            <p className="muted">{t("godMapHint")}</p>
            <GodMap
              users={users}
              selected={selected}
              onToggle={toggle}
              onMove={(userIds, lat, lon) =>
                void run(() => godApi.bulk(key, { user_ids: userIds, move: { lat, lon } }))
              }
            />
            {users.some((u) => u.lat === null) && (
              <p className="muted">
                {t("godOffMap")}: {users.filter((u) => u.lat === null).map((u) => u.display_name).join(", ")}
              </p>
            )}
          </>
        )}
      </Panel>

      <Panel tone="lav" title={`2 · ${t("godStepDo")}`}>
        {none && <p className="god-needpick">{t("godNeedPick")}</p>}

        <h3 className="god-h">{t("godScenariosTitle")}</h3>
        <div className="god-scenarios">
          {SCENARIOS.map((sc) => (
            <button key={sc.id} type="button" disabled={none} onClick={() => onSelection({ override: sc.pins })}>
              <strong>{t(sc.label)}</strong>
              <small>{t(sc.hint)}</small>
            </button>
          ))}
        </div>

        <h3 className="god-h">{t("godBuyTitle")}</h3>
        <div className="btn-row">
          {BUY.map((b) => (
            <button
              key={b.kind}
              type="button"
              disabled={none}
              onClick={() => onSelection({ purchase: { kind: b.kind } })}
            >
              + {t(b.label)}
            </button>
          ))}
        </div>

        <details className="god-more">
          <summary>
            {t("godFineTune")}
            {fineTuneCount > 0 ? ` (${fineTuneCount})` : ""}
          </summary>
          <p className="muted">{t("godFineTuneHint")}</p>
          <div className="god-fields">
            {VITAL_FIELDS.map((f) => (
              <label key={f.key} className="field">
                <span>{t(f.label)}</span>
                {f.bool ? (
                  <select
                    value={fields[f.key] ?? ""}
                    onChange={(e) => setFields({ ...fields, [f.key]: e.currentTarget.value })}
                  >
                    <option value="">{t("godKeep")}</option>
                    <option value="yes">{t("godYes")}</option>
                    <option value="no">{t("godNo")}</option>
                  </select>
                ) : (
                  <input
                    type="number"
                    min={0}
                    step={f.step ?? 1}
                    placeholder={t("godKeep")}
                    value={fields[f.key] ?? ""}
                    onChange={(e) => setFields({ ...fields, [f.key]: e.currentTarget.value })}
                  />
                )}
              </label>
            ))}
          </div>
          <div className="btn-row">
            <button
              type="button"
              disabled={none || fineTuneCount === 0}
              onClick={() => {
                onSelection({ override: vitalsOverride() });
                setFields({});
              }}
            >
              {t("godApply")}
            </button>
            <button type="button" disabled={fineTuneCount === 0} onClick={() => setFields({})}>
              {t("godResetForm")}
            </button>
          </div>
        </details>

        <h3 className="god-h">{t("godUndoTitle")}</h3>
        <div className="btn-row">
          <button type="button" disabled={none} onClick={() => onSelection({ clear_override: true })}>
            {t("godClearPins")}
          </button>
          <button
            type="button"
            className="god-danger"
            disabled={none}
            onClick={() => {
              if (window.confirm(t("godConfirmDeletePurchases"))) onSelection({ delete_purchases: true });
            }}
          >
            {t("godDeleteAllPurchases")}
          </button>
        </div>
      </Panel>

      <Panel tone="pink" title={t("godPurchasesTitle")}>
        {purchases.length === 0 ? (
          <p className="muted">{t("godNoPurchases")}</p>
        ) : (
          <ul className="god-purchases">
            {purchases.map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{p.username}</strong> · {p.kind}
                  {p.amount_ml ? ` ${p.amount_ml}ml` : ""} ·{" "}
                  <span className="muted">{p.delivered ? t("godPlayed") : t("godQueued")}</span>
                </span>
                <button type="button" onClick={() => void run(() => godApi.deletePurchase(key, p.id))}>
                  {t("godDelete")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </main>
  );
}

function UserCard({
  user,
  checked,
  onToggle,
  onSet,
  onClear,
  onBuy,
  t,
}: {
  user: GodUser;
  checked: boolean;
  onToggle: () => void;
  onSet: (o: GodOverride) => void;
  onClear: () => void;
  onBuy: (kind: GodPurchaseKind) => void;
  t: (k: StringKey) => string;
}) {
  const pinCount = Object.keys(user.pins).length;
  return (
    <li className={`god-user${checked ? " god-user-on" : ""}`}>
      <label className="god-user-head">
        <input type="checkbox" checked={checked} onChange={onToggle} />
        <span className="god-user-name">
          <strong>{user.display_name}</strong>
          <small className="muted">@{user.username}</small>
        </span>
        {pinCount > 0 && (
          <button
            type="button"
            className="god-pinbadge"
            title={JSON.stringify(user.pins)}
            onClick={(e) => {
              e.preventDefault();
              onClear();
            }}
          >
            {pinCount} {t("godPinned")} ✕
          </button>
        )}
      </label>
      <div className="god-user-nums">
        <NumberField
          label={t("godColSteps")}
          value={user.steps}
          pinned={"steps" in user.pins}
          onCommit={(v) => onSet({ steps: v })}
        />
        <NumberField
          label={t("godColSleep")}
          value={user.sleep_hours}
          step={0.5}
          pinned={"sleep_hours" in user.pins}
          onCommit={(v) => onSet({ sleep_hours: v })}
        />
        <NumberField
          label={t("godColWater")}
          value={user.water_ml}
          pinned={"water_ml" in user.pins}
          onCommit={(v) => onSet({ water_ml: v })}
        />
      </div>
      <div className="god-buy">
        {BUY.map((b) => (
          <button key={b.kind} type="button" onClick={() => onBuy(b.kind)}>
            + {t(b.label)}
          </button>
        ))}
      </div>
    </li>
  );
}

/** Edit-in-place number: commits on blur or Enter, so typing never fires a request per key. */
function NumberField({
  label,
  value,
  pinned,
  step = 1,
  onCommit,
}: {
  label: string;
  value: number;
  pinned: boolean;
  step?: number;
  onCommit: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft !== "" && Number(draft) !== value && Number(draft) >= 0) {
      onCommit(Number(draft));
    }
    setDraft(null);
  };
  return (
    <label className="god-numfield">
      <span>{label}</span>
      <input
        className={`god-num${pinned ? " god-pinned" : ""}`}
        type="number"
        min={0}
        step={step}
        value={draft ?? value}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    </label>
  );
}
