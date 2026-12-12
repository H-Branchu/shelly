import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ApiError,
  simApi,
  STORAGE_PREFIX,
  wristbandApi,
  type ConsumptionTotals,
  type Product,
  type Scenario,
  type SimStatus,
  type Wristband,
} from "../api";
import { useAuth } from "../auth/AuthContext";
import { useLang, wristbandErrorKey, type StringKey } from "../auth/i18n";
import { nextPollDelay } from "./poll";
import "./wristband.css";

const CACHE_KEY = `${STORAGE_PREFIX}wristband`;

type Data = {
  band: Wristband | null;
  me: ConsumptionTotals | null;
  crew: ConsumptionTotals | null;
  catalog: Product[];
  updatedAt: number;
};

function readCache(): Data | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Data) : null;
  } catch {
    return null;
  }
}

const SCENARIOS: { name: Scenario; key: StringKey }[] = [
  { name: "hot_afternoon", key: "simHot" },
  { name: "crew_dinner", key: "simDinner" },
  { name: "night_out", key: "simNight" },
  { name: "water_round", key: "simWaterRound" },
];
const CATEGORY_ORDER = [
  "water",
  "soft_drink",
  "energy_drink",
  "alcohol",
  "food",
  "merch",
  "other",
];

/** Link your Beach Please wristband and see how the crew's purchases affect Shelly. */
export function WristbandPage() {
  const { online } = useAuth();
  const { t, lang } = useLang();
  const [data, setData] = useState<Data | null>(readCache);
  const [sim, setSim] = useState<SimStatus | null>(null);
  const [view, setView] = useState<"crew" | "me">("crew");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);
  const [paid, setPaid] = useState<string | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const failures = useRef(0);

  const locale = lang === "ro" ? "ro-RO" : "en-GB";
  const lei = (bani: number) =>
    `${(bani / 100).toLocaleString(locale, { maximumFractionDigits: 2 })} lei`;
  const time = (iso: string | null | number) =>
    iso === null
      ? "–"
      : new Date(iso).toLocaleTimeString(locale, {
          hour: "2-digit",
          minute: "2-digit",
        });
  const name = (
    p: { name_en: string; name_ro: string } | undefined,
    fallback = "?",
  ) => (p ? (lang === "ro" ? p.name_ro : p.name_en) : fallback);

  /** Returns false when our server couldn't be reached (so polling backs off). */
  const refresh = useCallback(async (): Promise<boolean> => {
    try {
      const [band, catalog] = await Promise.all([
        wristbandApi.get(),
        wristbandApi.catalog(),
      ]);
      const [me, crew] = band
        ? await Promise.all([
            wristbandApi.me(),
            wristbandApi.crewTotals().catch(() => null),
          ])
        : [null, null];
      const next = { band, me, crew, catalog, updatedAt: Date.now() };
      localStorage.setItem(CACHE_KEY, JSON.stringify(next));
      setData(next);
      setSim(await simApi.status().catch(() => null)); // 404 = simulator off
      return true;
    } catch {
      return false; // offline or server down: keep showing the cached data
    }
  }, []);

  // Poll every 4 s while this page is open, backing off when refreshes fail.
  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const ok = document.visibilityState !== "visible" || (await refresh());
      failures.current = ok ? 0 : failures.current + 1;
      if (!cancelled) timer = setTimeout(tick, nextPollDelay(failures.current));
    };
    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [online, refresh]);

  async function run(action: () => Promise<unknown>, paidFor?: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setPaid(null);
    try {
      await action();
      if (paidFor) setPaid(paidFor);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "errGeneric"
          : wristbandErrorKey(err),
      );
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  const offlineNote = !online && (
    <p className="auth-offline">
      {t("wbOffline")}
      {data && ` (${t("lastUpdated")} ${time(data.updatedAt)})`}
    </p>
  );
  const errorNote = error && (
    <p className="auth-error" role="alert">
      {t(error)}
    </p>
  );
  const simulatedBadge = <p className="wb-fake">{t("wbSimulated")}</p>;
  const canAct = !busy && online;

  // --- not linked yet ---------------------------------------------------------
  if (!data?.band) {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      run(() => wristbandApi.link(code));
    };
    return (
      <main className="crew-page wb-page">
        <div className="crew-emoji" aria-hidden>
          🎟️
        </div>
        <h1>{t("wbTitle")}</h1>
        <p className="crew-muted">{t("wbIntro")}</p>
        {simulatedBadge}
        {offlineNote}
        <form className="crew-form" onSubmit={submit}>
          <label>
            {t("wbCodeLabel")}
            <input
              className="crew-code-input"
              value={code}
              onChange={(e) => setCode(e.currentTarget.value.toUpperCase())}
              placeholder="BP-K7PQ-M3XA"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              required
              minLength={8}
              maxLength={40}
            />
          </label>
          {errorNote}
          <button type="submit" className="auth-submit" disabled={!canAct}>
            {busy ? t("busy") : t("wbLink")}
          </button>
        </form>
        {sim && (
          <>
            <div className="crew-or">
              <span>{t("or")}</span>
            </div>
            <button
              type="button"
              className="crew-secondary"
              disabled={!canAct}
              onClick={() => run(() => simApi.newWristband())}
            >
              {t("wbNoBand")}
            </button>
          </>
        )}
      </main>
    );
  }

  // --- linked -----------------------------------------------------------------
  const { band, catalog, me } = data;
  const shown = view === "crew" && data.crew ? data.crew : me;
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const byCategory = CATEGORY_ORDER.map((c) =>
    catalog.filter((p) => p.category === c),
  ).filter((group) => group.length);

  return (
    <main className="crew-page wb-page">
      {band.simulated && simulatedBadge}
      {offlineNote}
      {shown?.stale && (
        <p className="auth-offline" role="status">
          {t("wbStale")} {time(shown.last_synced_at)}.
        </p>
      )}

      {shown && (
        <section className="crew-section">
          <h2>{t("wbTodayTitle")}</h2>
          <div className="wb-switch" role="tablist">
            {data.crew && (
              <button
                type="button"
                role="tab"
                aria-selected={shown === data.crew}
                className={shown === data.crew ? "active" : ""}
                onClick={() => setView("crew")}
              >
                {t("wbCrew")}
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={shown !== data.crew}
              className={shown !== data.crew ? "active" : ""}
              onClick={() => setView("me")}
            >
              {t("wbMe")}
            </button>
          </div>
          <p className="crew-small">
            {shown === data.crew ? t("wbCrewTotals") : t("wbOnlyYou")} ·{" "}
            {shown.people} {t(shown.people === 1 ? "wbOneBand" : "wbBands")} ·{" "}
            {t("wbSince")} {time(shown.day_started_at)}
          </p>
          <div className="wb-stats">
            <Stat
              emoji="💧"
              label={t("wbWater")}
              value={`${(shown.water_ml / 1000).toLocaleString(locale)} L`}
              sub={`${t("wbLastAt")} ${time(shown.last_water_at)}`}
            />
            <Stat
              emoji="🍔"
              label={t("wbFood")}
              value={String(shown.food_items)}
              sub={`${t("wbLastAt")} ${time(shown.last_food_at)}`}
            />
            <Stat
              emoji="🍺"
              label={t("wbAlcohol")}
              value={`${shown.alcoholic_drinks} ${t("wbDrinks")}`}
              sub={`${shown.alcohol_units.toLocaleString(locale)} ${t("wbUnits")}`}
            />
            <Stat
              emoji="⚡"
              label={t("wbCaffeine")}
              value={`${shown.energy_drinks} ${t("wbDrinks")}`}
              sub={`${t("wbLastAt")} ${time(shown.last_energy_drink_at)}`}
            />
          </div>
        </section>
      )}

      {sim && (
        <section className="crew-section wb-sim">
          <h2>{t("simTitle")}</h2>
          {errorNote}
          {paid && (
            <p className="wb-paid" role="status">
              ✓ {t("simPaid")}: {paid}
            </p>
          )}

          <h3>{t("simBar")}</h3>
          <p className="crew-small">{t("simBarHint")}</p>
          {byCategory.map((group) => (
            <div className="wb-products" key={group[0].category}>
              {group.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="wb-product"
                  disabled={!canAct}
                  onClick={() =>
                    run(
                      () => simApi.purchase(p.id),
                      `${name(p)} · ${lei(p.price)}`,
                    )
                  }
                >
                  <span aria-hidden>{p.emoji}</span>
                  <span className="wb-product-name">{name(p)}</span>
                  <span className="crew-small">{lei(p.price)}</span>
                </button>
              ))}
            </div>
          ))}

          <h3>{t("simScenarios")}</h3>
          <div className="wb-chips">
            {SCENARIOS.map((s) => (
              <button
                key={s.name}
                type="button"
                disabled={!canAct}
                onClick={() => run(() => simApi.scenario(s.name))}
              >
                {t(s.key)}
              </button>
            ))}
          </div>

          <h3>
            {t("simClock")}: {time(sim.festival_now)} ({sim.time_scale}×)
          </h3>
          <div className="wb-chips">
            {[1, 60].map((scale) => (
              <button
                key={scale}
                type="button"
                className={sim.time_scale === scale ? "active" : ""}
                disabled={!canAct}
                onClick={() => run(() => simApi.clock({ scale }))}
              >
                {scale === 1 ? "1×" : "1 min = 1 h"}
              </button>
            ))}
            <button
              type="button"
              disabled={!canAct}
              onClick={() => run(() => simApi.clock({ skip_hours: 1 }))}
            >
              {t("simSkip")}
            </button>
          </div>

          <h3>{t("simApi")}</h3>
          <div className="wb-chips">
            {(["up", "down", "slow"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={sim.provider_mode === mode ? "active" : ""}
                disabled={!canAct}
                onClick={() => run(() => simApi.provider(mode))}
              >
                {t(
                  mode === "up"
                    ? "simUp"
                    : mode === "down"
                      ? "simDown"
                      : "simSlow",
                )}
              </button>
            ))}
            <button
              type="button"
              className={sim.messy ? "active" : ""}
              disabled={!canAct}
              onClick={() =>
                run(() => simApi.provider(sim.provider_mode, !sim.messy))
              }
            >
              {t("simMessy")}
            </button>
          </div>

          <div className="wb-chips">
            <button
              type="button"
              disabled={!canAct}
              onClick={() => run(() => simApi.reset("me"))}
            >
              {t("simReset")}
            </button>
            {data.crew && (
              <button
                type="button"
                disabled={!canAct}
                onClick={() => run(() => simApi.reset("crew"))}
              >
                {t("simResetCrew")}
              </button>
            )}
          </div>
        </section>
      )}

      <section className="crew-section">
        <h2>{t("wbRecent")}</h2>
        <p className="crew-small">
          {band.code} · {t("wbOnlyYou")}
        </p>
        {band.recent.length === 0 ? (
          <p className="crew-small">{t("wbNoTaps")}</p>
        ) : (
          <ul className="wb-recent">
            {band.recent.map((tx) => {
              const first = tx.items[0];
              const p = first ? byId.get(first.product_id) : undefined;
              const label =
                tx.type === "top-up"
                  ? t("wbTopUpTx")
                  : tx.items
                      .map(
                        (i) =>
                          `${name(byId.get(i.product_id), i.name)}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`,
                      )
                      .join(", ");
              return (
                <li key={tx.id} className={tx.refunded ? "wb-refunded" : ""}>
                  <span aria-hidden>
                    {tx.type === "top-up"
                      ? "💳"
                      : tx.type === "refund"
                        ? "↩️"
                        : (p?.emoji ?? "🧾")}
                  </span>
                  <span className="wb-recent-what">
                    {tx.type === "refund"
                      ? `${t("wbRefundTx")}: ${label}`
                      : label}
                    <span className="crew-small">
                      {time(tx.timestamp)} · {tx.vendor}
                      {tx.refunded && ` · ${t("wbRefunded")}`}
                    </span>
                  </span>
                  <span>{lei(tx.total)}</span>
                  {sim && tx.type === "purchase" && !tx.refunded && (
                    <button
                      type="button"
                      className="wb-refund"
                      disabled={!canAct}
                      onClick={() => run(() => simApi.refund(tx.id))}
                    >
                      {t("wbRefund")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <button
        type="button"
        className="crew-leave"
        disabled={!canAct}
        onClick={() => {
          if (!confirmUnlink) return setConfirmUnlink(true);
          setConfirmUnlink(false);
          run(() => wristbandApi.unlink());
        }}
        onBlur={() => setConfirmUnlink(false)}
      >
        {confirmUnlink ? t("wbUnlinkConfirm") : t("wbUnlink")}
      </button>
    </main>
  );
}

function Stat(props: {
  emoji: string;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="wb-stat">
      <span className="wb-stat-emoji" aria-hidden>
        {props.emoji}
      </span>
      <span className="crew-small">{props.label}</span>
      <strong>{props.value}</strong>
      <span className="crew-small">{props.sub}</span>
    </div>
  );
}
