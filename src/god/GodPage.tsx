import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ApiError,
  godApi,
  NetworkError,
  type GodBulk,
  type GodPurchase,
  type GodUser,
} from "../api";
import { useLang, type StringKey } from "../auth/i18n";
import { GodActions } from "./GodActions";
import { PRESETS, presetPins, SHIFTS, type Preset } from "./godConfig";
import { GodMap } from "./GodMap";
import { GodPeople } from "./GodPeople";
import { clampToVenue, PLACES, spreadAround } from "./placement";
import "./god.css";

const KEY_STORAGE = "shellyGodKey"; // sessionStorage, not localStorage: closing the tab forgets it
const POLL_MS = 3_000;

function errorKey(err: unknown): StringKey {
  if (err instanceof NetworkError) return "godNetwork";
  if (err instanceof ApiError) {
    if (err.status === 404) return "godDisabled";
    if (err.status === 429) return "godTooMany";
    if (err.status === 401) return "godWrongKey";
  }
  return "errGeneric";
}

/** The demo / judging control panel, built for a desktop screen. No user account, only the key. */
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
  const [setTo, setSetTo] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (k: string) => {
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
  }, []);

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
    const id = window.setTimeout(() => setNotice(null), 2_000);
    return () => window.clearTimeout(id);
  }, [notice]);

  // Esc drops the selection, like closing a menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target instanceof HTMLInputElement)) setSelected(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      await load(key);
      setNotice(t("godApplied"));
    } catch (err) {
      setError(errorKey(err));
      await load(key);
    }
  }

  const ids = useMemo(() => [...selected], [selected]);
  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onBulk = (body: Omit<GodBulk, "user_ids">) =>
    void run(() => godApi.bulk(key, { user_ids: ids, ...body }));

  /**
   * Put people at a spot. Always inside the grounds (outside them the phones and the
   * crew's apart timer ignore a position), and a group is fanned out around the spot
   * so nobody sits exactly on top of someone else. The dots jump at once; the server
   * answer only confirms it.
   */
  function place(userIds: number[], lat: number, lon: number) {
    const spots = spreadAround(clampToVenue({ lat, lon }), userIds.length);
    const at = new Map(userIds.map((id, i) => [id, spots[i]]));
    setUsers((prev) =>
      prev.map((u) => {
        const spot = at.get(u.user_id);
        return spot ? { ...u, lat: spot.lat, lon: spot.lon } : u;
      }),
    );
    void run(() => Promise.all(userIds.map((id) => godApi.move(key, id, at.get(id)!.lat, at.get(id)!.lon))));
  }

  /**
   * Make these people look like a preset. It starts them from a clean Shelly (so one
   * preset never leaks into the next), replaces their purchases with the preset's drinks,
   * and moves them: one place for everyone, or fanned out across several.
   */
  async function applyPreset(preset: Preset, userIds: number[]) {
    await godApi.bulk(key, {
      user_ids: userIds,
      delete_purchases: true,
      override: presetPins(preset),
      purchases: (preset.drinks ?? []).map((d) => ({ kind: d.kind, minutes_ago: d.minutesAgo })),
    });
    const places = (preset.places ?? []).flatMap((id) => PLACES.filter((p) => p.id === id));
    if (places.length === 0) return;
    await Promise.all(
      places.flatMap((place, i) => {
        const group = userIds.filter((_, n) => n % places.length === i);
        const spots = spreadAround(clampToVenue(place), group.length);
        return group.map((id, n) => godApi.move(key, id, spots[n].lat, spots[n].lon));
      }),
    );
  }

  const onPreset = (preset: Preset) => void run(() => applyPreset(preset, ids));

  /** Everyone selected gets the next preset in the list, round and round. */
  const onShowcase = () =>
    void run(() => Promise.all(ids.map((id, i) => applyPreset(PRESETS[i % PRESETS.length], [id]))));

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
    setSelected(new Set());
  }

  if (!authed) {
    return (
      <main className="god-login">
        <form className="god-login-card" onSubmit={unlock}>
          <h1>{t("godTitle")}</h1>
          <p>{t("godKeyPrompt")}</p>
          <input
            type="password"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.currentTarget.value)}
            placeholder={t("godKeyPlaceholder")}
            aria-label={t("godKeyPlaceholder")}
          />
          <button type="submit" className="god-primary">
            {t("godUnlock")}
          </button>
          {error && (
            <p className="god-error" role="alert">
              {t(error)}
            </p>
          )}
        </form>
      </main>
    );
  }

  const festivalTime = new Date(now + offsetMs);
  const picked = users.filter((u) => selected.has(u.user_id));

  return (
    <main className="god-app">
      <header className="god-bar">
        <h1>{t("godTitle")}</h1>

        <div className="god-clock">
          <strong>{festivalTime.toLocaleString()}</strong>
          <span className={`god-tag${offsetMs !== 0 ? " god-tag-fake" : ""}`}>
            {offsetMs !== 0
              ? `${t("godClockShifted")} ${offsetMs > 0 ? "+" : ""}${(offsetMs / 3_600_000).toFixed(1)}h`
              : t("godClockIsReal")}
          </span>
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
          <input
            type="datetime-local"
            value={setTo}
            onChange={(e) => setSetTo(e.currentTarget.value)}
            aria-label={t("godClockJump")}
            title={t("godClockJump")}
          />
          <button
            type="button"
            disabled={!setTo}
            onClick={() => void run(() => godApi.setClock(key, { set_to: new Date(setTo).toISOString() }))}
          >
            {t("godClockSet")}
          </button>
        </div>

        <div className="god-bar-end">
          {error && (
            <span className="god-error" role="alert">
              {t(error)}
            </span>
          )}
          <span className="god-live" title={t("godLiveHint")}>
            {t("godLive")}
          </span>
          <button type="button" onClick={() => setLang(lang === "en" ? "ro" : "en")}>
            {lang === "en" ? "RO" : "EN"}
          </button>
          <button type="button" onClick={lock}>
            {t("godLock")}
          </button>
        </div>
      </header>

      <div className="god-grid">
        <GodPeople
          users={users}
          selected={selected}
          onToggle={toggle}
          onSelect={(list) => setSelected(new Set(list))}
        />

        <section className="god-pane god-mappane" aria-label={t("godTabMap")}>
          <header className="god-pane-head">
            <h2>{t("godTabMap")}</h2>
            <span className="god-hint">{t("godMapHint")}</span>
          </header>
          <GodMap users={users} selected={selected} onToggle={toggle} onMove={place} />
          {users.some((u) => u.lat === null) && (
            <p className="god-foot">
              {t("godOffMap")}: {users.filter((u) => u.lat === null).map((u) => u.display_name).join(", ")}
            </p>
          )}
        </section>

        <GodActions
          count={selected.size}
          names={picked.map((u) => u.display_name)}
          purchases={purchases}
          onBulk={onBulk}
          onPreset={onPreset}
          onShowcase={onShowcase}
          onPlace={(lat, lon) => place(ids, lat, lon)}
          onDeletePurchase={(id) => void run(() => godApi.deletePurchase(key, id))}
        />
      </div>

      {notice && (
        <div className="god-toast" role="status" aria-live="polite">
          ✓ {notice}
        </div>
      )}
    </main>
  );
}
