import { useCallback, useEffect, useMemo, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import {
  onStepsError,
  onStepsUpdated,
  requestPermission,
  startTracking,
  stopTracking,
  type StepsReading,
} from "tauri-plugin-steps-api";
import { api, rewardsApi, type BatteryReading, type NotificationItem } from "./api";
import { AlertBar } from "./alerts/AlertBar";
import { useAuth } from "./auth/AuthContext";
import { festivalDate, shiftToFestival } from "./clock";
import { useClockOffset } from "./god/useClock";
import { usePins } from "./god/usePins";
import { useLang, type StringKey } from "./auth/i18n";
import { batterySupported, batteryTone, watchBattery, type BatterySnapshot } from "./battery";
import { ensureNotificationPermission, startNotificationPolling } from "./notifications";
import { CrewPage } from "./crew/CrewPage";
import { CrewSetup } from "./crew/CrewSetup";
import { useCrew } from "./crew/CrewContext";
import { AccountPanel } from "./auth/AccountPanel";
import { StatsPanel } from "./stats/StatsPanel";
import { DevStatsPanel } from "./stats/DevStatsPanel";
import { PERMISSION_IDS } from "./permissions/permissions";
import { PERMISSION_META } from "./permissions/PermissionsGate";
import { usePermissions } from "./permissions/PermissionsContext";
import { ShareStoryButton } from "./share/ShareStoryButton";
import { WrappedPage } from "./share/WrappedPage";
import { buildStatusSlide, moodFromState } from "./share/wrappedSlides";
import { buildWrappedStats } from "./share/wrappedStats";
import { useSyncedStats } from "./share/useSyncedStats";
import { RewardsCard } from "./rewards/RewardsCard";
import { useReportHealth } from "./rewards/healthReport";
import { clearRewards, setRewards, todaysGoal, useRewards } from "./rewards/store";
import { isWrappedUnlocked, WRAPPED_PREVIEW } from "./share/wrappedGate";
import type { MascotStatus } from "./share/types";
import { ShellyStudio } from "./pages/ShellyStudio";
import { ShellyStage } from "./shelly/ShellyStage";
import { useAvatarVitals } from "./shelly/useAvatarVitals";
import { Clock } from "./ui/Clock";
import { Panel } from "./ui/Panel";
import {
  CrewIcon,
  MapIcon,
  SettingsIcon,
  ShellIcon,
  TabBar,
  TicketIcon,
  type TabItem,
} from "./ui/TabBar";
import {
  checkPhoneActivityAccess,
  openPhoneActivityAccessSettings,
  queryPhoneActivity,
  type AccessStatus,
  type ActivityResult,
} from "./phoneActivity";
import { useLiveLocation } from "./useLiveLocation";
import { FestivalMap } from "./map/FestivalMap";
import { WristbandPage } from "./wristband/WristbandPage";
import "./App.css";

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0 ? `${hours}h ${remainder}m` : `${remainder}m`;
}

function formatTimestamp(iso: string): string {
  const date = shiftToFestival(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type Translate = (key: StringKey) => string;

function describeAccess(status: AccessStatus, t: Translate): string {
  switch (status) {
    case "granted":
      return t("phoneAccessGranted");
    case "denied":
      return t("phoneAccessDenied");
    case "unsupported":
      return t("phoneAccessUnsupported");
    case "unavailable":
      return t("phoneAccessUnavailable");
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

function describeActivity(result: ActivityResult, t: Translate): string {
  switch (result.status) {
    case "available":
      return t("phoneAvailable");
    case "partial":
      return t("phonePartial");
    case "permission_denied":
      return t("phoneDenied");
    case "history_unavailable":
      return t("phoneNoHistory");
    case "unsupported":
      return t("phoneUnsupported");
    case "unavailable":
      return t("phoneUnavailable");
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
}

type Tab = "home" | "map" | "crew" | "wristband" | "settings";

function App() {
  const { user, online: netOnline } = useAuth();
  const { t } = useLang();
  const { states: permStates, reopenChecklist } = usePermissions();
  // Notifications are private to the logged-in account (AuthGate guarantees a user).
  const clientId = user?.username ?? "";
  const { crew } = useCrew();
  const pins = usePins();
  useClockOffset(); // re-render time-based UI (Wrapped unlock, timestamps) when the clock moves
  const [tab, setTab] = useState<Tab>("home");
  const [studioOpen, setStudioOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [readings, setReadings] = useState<BatteryReading[]>([]);
  const [deviceFilter, setDeviceFilter] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [level, setLevel] = useState(80);
  const [charging, setCharging] = useState(false);
  const [note, setNote] = useState("");
  const [liveBattery, setLiveBattery] = useState<BatterySnapshot | null>(null);
  const [batteryError, setBatteryError] = useState("");
  const [online, setOnline] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [notifTitle, setNotifTitle] = useState("Shelly Alert");
  const [notifBody, setNotifBody] = useState("Hello from the server!");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifError, setNotifError] = useState("");
  const {
    location,
    status: locationStatus,
    error: locationError,
    isWatching,
    startWatching,
    stopWatching,
    refreshOnce,
  } = useLiveLocation();

  const [reading, setReading] = useState<StepsReading | null>(null);
  const [stepsError, setStepsError] = useState("");
  const [phoneAccess, setPhoneAccess] = useState<AccessStatus | null>(null);
  const [phoneActivity, setPhoneActivity] = useState<ActivityResult | null>(null);
  const [phoneBusy, setPhoneBusy] = useState<"checking" | "opening" | "querying" | null>(null);
  const [phoneError, setPhoneError] = useState("");
  const inTauri = isTauri();
  const {
    vitals,
    evaluation,
    activeAction,
    threshold,
    drinkWater,
    eatFood,
    drinkEnergy,
    drinkAlcohol,
    addSunExposure,
    toggleShade,
    toggleDehydration,
    toggleCrewSplit,
    advanceTimeMinutes,
    resetVitals,
    crewAvatar,
  } = useAvatarVitals({ inCrew: Boolean(user && crew), online: netOnline });
  // Refreshed whenever Wrapped opens; cached for offline.
  const syncedStats = useSyncedStats(wrappedOpen);

  // Sync the phone's step count to the stats table (private until the user
  // opts in), so Wrapped and the realtime table read the same numbers. The
  // plugin only reports every few minutes, so no extra throttling is needed.
  const liveSteps = reading?.steps ?? null;
  useEffect(() => {
    if (liveSteps === null || liveSteps <= 0) return;
    api.pushStats({ steps: liveSteps }).catch(() => {
      // offline: the next reading will try again
    });
  }, [liveSteps]);

  // Daily goals (#39): the crew's average health for the day wins sponsor rewards.
  // In a crew every phone draws the same shared Shelly (#38), so they all report
  // the same health.
  const inCrew = Boolean(user && crew);
  useReportHealth(inCrew ? evaluation.healthPercent : null);
  const { rewards } = useRewards(inCrew);
  const goalToday = todaysGoal(rewards);
  useEffect(() => clearRewards(), [user?.id, crew?.id]);
  const onStatusShared = () => {
    if (inCrew) void rewardsApi.storyShared().then(setRewards, () => {});
  };

  const refresh = useCallback(async () => {
    try {
      await api.health();
      setOnline(true);
      setError("");
      // Battery is a separate card: if only its endpoint fails, the rest of the
      // app (health, location, steps) keeps working.
      try {
        setReadings(await api.listBatteryReadings());
        setBatteryError("");
      } catch (e) {
        setBatteryError(e instanceof Error ? e.message : String(e));
      }
    } catch (e) {
      setOnline(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    // Firefox and iOS Safari have no Battery Status API; manual logging covers them.
    if (!batterySupported()) return;

    let disposed = false;
    let stop: (() => void) | null = null;

    watchBattery(
      (snapshot) => {
        if (!disposed) setLiveBattery(snapshot);
      },
      (e) => {
        if (!disposed) setBatteryError(e.message);
      },
    )
      .then((off) => {
        if (disposed) off();
        else stop = off;
      })
      .catch((e) => {
        if (!disposed) setBatteryError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      disposed = true;
      stop?.();
    };
  }, []);

  const devices = useMemo(() => {
    // The backend returns newest first, so the first row per device is its latest.
    const latest = new Map<string, BatteryReading>();
    for (const r of readings) {
      if (!latest.has(r.device_name)) latest.set(r.device_name, r);
    }
    return Array.from(latest.values());
  }, [readings]);

  const filteredReadings = useMemo(
    () => (deviceFilter ? readings.filter((r) => r.device_name === deviceFilter) : readings),
    [readings, deviceFilter],
  );

  useEffect(() => {
    // Deleting a device's last reading removes it from the filter options.
    if (deviceFilter && !devices.some((d) => d.device_name === deviceFilter)) {
      setDeviceFilter("");
    }
  }, [devices, deviceFilter]);

  useEffect(() => {
    // The steps plugin only exists inside the Tauri webview; in a plain browser
    // (e.g. the Docker/FastAPI build) `listen` would reject with no handler.
    if (!inTauri) return;
    let disposed = false;
    const unlisteners: Array<() => void> = [];

    const track = (pending: Promise<() => void>) => {
      pending
        .then((off) => {
          if (disposed) off();
          else unlisteners.push(off);
        })
        .catch((e) => {
          if (!disposed) setStepsError(String(e));
        });
    };

    track(
      onStepsUpdated((r) => {
        setReading(r);
        setStepsError("");
      }),
    );
    track(onStepsError(setStepsError));

    return () => {
      disposed = true;
      unlisteners.forEach((off) => off());
    };
  }, [inTauri]);

  useEffect(() => {
    // Start polling even while `online` is false: the poller swallows network
    // errors and starts delivering as soon as the backend comes back.
    if (!clientId) return;
    return startNotificationPolling(clientId, (item) => {
      setNotifications((prev) => [item, ...prev]);
    });
  }, [clientId]);

  useEffect(() => {
    // Returning from Android Settings does not change access by itself; re-check
    // when the app regains focus so the user does not have to press the button.
    if (!inTauri || phoneAccess !== "denied") return;
    let disposed = false;
    const recheck = () => {
      checkPhoneActivityAccess()
        .then(({ status }) => {
          if (!disposed) setPhoneAccess(status);
        })
        .catch(() => {
          // Keep the last known status; the Check button surfaces errors.
        });
    };
    window.addEventListener("focus", recheck);
    return () => {
      disposed = true;
      window.removeEventListener("focus", recheck);
    };
  }, [inTauri, phoneAccess]);

  async function startSteps() {
    try {
      if (!(await requestPermission())) {
        setStepsError(t("stepsDenied"));
        return;
      }
      setStepsError("");
      await startTracking();
    } catch (e) {
      setStepsError(String(e));
    }
  }

  async function stopSteps() {
    try {
      await stopTracking();
      setStepsError("");
    } catch (e) {
      setStepsError(String(e));
    }
  }

  async function sendTestNotification() {
    if (!clientId || !notifTitle.trim() || !notifBody.trim()) return;
    try {
      setNotifError("");
      // Called from the click so the browser may show its permission prompt.
      await ensureNotificationPermission();
      await api.sendNotification(clientId, notifTitle.trim(), notifBody.trim());
    } catch (e) {
      setNotifError(e instanceof Error ? e.message : String(e));
    }
  }

  async function checkPhoneAccess() {
    if (!inTauri) return;
    setPhoneBusy("checking");
    setPhoneError("");
    try {
      const { status } = await checkPhoneActivityAccess();
      setPhoneAccess(status);
    } catch (e) {
      setPhoneError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhoneBusy(null);
    }
  }

  async function openPhoneAccessSettings() {
    if (!inTauri) return;
    setPhoneBusy("opening");
    setPhoneError("");
    try {
      const { status } = await openPhoneActivityAccessSettings();
      if (status === "opened") {
        // Opening Settings is not a grant; the focus effect re-checks after the
        // user comes back, and this immediate check keeps the UI honest.
        const { status: access } = await checkPhoneActivityAccess();
        setPhoneAccess(access);
      } else if (status === "unsupported") {
        setPhoneAccess("unsupported");
      } else {
        setPhoneError(t("phoneOpenFail"));
      }
    } catch (e) {
      setPhoneError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhoneBusy(null);
    }
  }

  async function queryTodayPhoneActivity() {
    if (!inTauri) return;
    setPhoneBusy("querying");
    setPhoneError("");
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    try {
      const result = await queryPhoneActivity(startOfDay.getTime(), Date.now());
      setPhoneActivity(result);
      if (result.status === "permission_denied") setPhoneAccess("denied");
      if (result.status === "unsupported") setPhoneAccess("unsupported");
    } catch (e) {
      setPhoneError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhoneBusy(null);
    }
  }

  async function logReading(e: React.FormEvent) {
    e.preventDefault();
    if (!deviceName.trim() || !online) return;
    try {
      await api.createBatteryReading({
        device_name: deviceName.trim(),
        level,
        charging,
        note: note.trim(),
      });
      setNote("");
      setDeviceName("");
      setBatteryError("");
      await refresh();
    } catch (err) {
      setBatteryError(err instanceof Error ? err.message : String(err));
    }
  }

  async function logLiveDevice() {
    if (!liveBattery || !online) return;
    try {
      await api.createBatteryReading({
        device_name: t("batteryThisDevice"),
        level: liveBattery.level,
        charging: liveBattery.charging,
        note: t("batteryAutoCaptured"),
      });
      setBatteryError("");
      await refresh();
    } catch (err) {
      setBatteryError(err instanceof Error ? err.message : String(err));
    }
  }

  async function removeReading(id: number) {
    try {
      await api.deleteBatteryReading(id);
      // Drop the row immediately; refresh keeps devices/filters in sync.
      setReadings((prev) => prev.filter((r) => r.id !== id));
      setBatteryError("");
    } catch (err) {
      setBatteryError(err instanceof Error ? err.message : String(err));
    }
  }

  if (studioOpen) {
    return <ShellyStudio onBack={() => setStudioOpen(false)} />;
  }

  // Wrapped is a seasonal recap, not a permanent tab: it opens over Home.
  // Personal numbers come from the realtime stats sync (/stats/me) plus the
  // phone's live step count; Shelly's festival history is not tracked yet, so
  // those slides stay honest "no data yet".
  const wrappedStats = buildWrappedStats({
    displayName: user?.display_name ?? null,
    liveSteps: pins.steps ?? reading?.steps ?? null,
    synced: syncedStats,
  });
  // The status story is the crew's Shelly exactly as the avatar engine has it.
  const mascotStatus: MascotStatus = {
    crewName: crew?.name ?? null,
    shellyState: evaluation.baseState,
    mood: moodFromState(evaluation.baseState),
    health: evaluation.healthPercent,
    members: crew?.members.length ?? null,
  };

  if (wrappedOpen) {
    return <WrappedPage stats={wrappedStats} onClose={() => setWrappedOpen(false)} />;
  }

  // Leaving or being removed from a crew while on its tab: fall back to Home.
  const activeTab: Tab =
    !crew && (tab === "crew" || tab === "wristband") ? "home" : tab;

  const tabs: TabItem<Tab>[] = [
    { id: "home", label: t("navHome"), icon: <ShellIcon />, tone: "peach" },
    // The map is available to everyone, crew or not: water and medical are the
    // reason the app has to work with no account and no signal.
    { id: "map", label: t("navMap"), icon: <MapIcon />, tone: "sky" },
    {
      id: "crew",
      label: t("navCrew"),
      icon: <CrewIcon />,
      tone: "lav",
      badge: crew?.members.length,
      disabled: !crew,
      hint: t("crewLocked"),
    },
    // The wristband feeds Shelly's water/food numbers; the crew is what makes
    // those numbers meaningful, so it unlocks with the crew like My crew does.
    {
      id: "wristband",
      label: t("navWristband"),
      icon: <TicketIcon />,
      tone: "sun",
      disabled: !crew,
      hint: t("crewLocked"),
    },
    { id: "settings", label: t("navSettings"), icon: <SettingsIcon />, tone: "mint" },
  ];

  const tabBar = <TabBar tabs={tabs} active={activeTab} onChange={setTab} />;

  // Shelly is raised by a crew: until you're in one, Home shows the create/join
  // screen and My crew stays locked. Settings stays available.
  if (!crew && activeTab !== "settings" && activeTab !== "map") {
    return (
      <>
        <CrewSetup />
        {tabBar}
      </>
    );
  }

  if (activeTab === "home") {
    const statusKey = `vitals_${evaluation.statusCode}` as StringKey;
    return (
      <>
        <main className="home-full">
          <ShellyStage fill state={evaluation.baseState} action={activeAction}>
            <Clock />
            <span className="home-chips">
              <span
                className={`chip ${evaluation.aboveThreshold ? "chip-high" : "chip-low"}`}
              >
                🐚 {evaluation.healthPercent}%
              </span>
              {goalToday && (
                <button
                  type="button"
                  className={`chip rw-chip ${
                    goalToday.average !== null && goalToday.average >= goalToday.goal
                      ? "chip-high"
                      : "chip-low"
                  }`}
                  aria-label={`${t("rewardsTitle")}: ${t("rewardsGoal")} ${goalToday.goal}%`}
                  onClick={() => setTab("crew")}
                >
                  🎯 {goalToday.average === null ? "—" : Math.round(goalToday.average)}/{goalToday.goal}%
                </button>
              )}
              {liveBattery && (
                <span className={`chip chip-${batteryTone(liveBattery.level)}`}>
                  {liveBattery.charging ? "⚡" : "🔋"} {liveBattery.level}%
                </span>
              )}
              {(pins.steps ?? reading?.steps) !== undefined && (
                <span className="chip">👟 {(pins.steps ?? reading?.steps ?? 0).toLocaleString()}</span>
              )}
            </span>
          </ShellyStage>
          <div className="home-bottom">
            <div className="home-alerts">
              <AlertBar />
            </div>
            <div className="home-dock">
              {isWrappedUnlocked(festivalDate(), undefined, WRAPPED_PREVIEW) && (
                <button
                  type="button"
                  className="home-pill"
                  onClick={() => setWrappedOpen(true)}
                >
                  🎁 {t("navWrapped")}
                </button>
              )}
              <ShareStoryButton
                slide={buildStatusSlide(mascotStatus)}
                label="shareStatus"
                compact
                onShared={onStatusShared}
              />
              <button type="button" className="home-pill" onClick={() => setStudioOpen(true)}>
                🐚 {t("openStudio")}
              </button>
            </div>

            <section className="home-vitals-dock" aria-label={t("vitalsHealth")}>
              <div className="vitals-head">
                <strong>{t(statusKey)}</strong>
                <span
                  className={`vitals-ticket ${evaluation.earlyTicketEligible ? "ok" : "warn"}`}
                >
                  🎟️{" "}
                  {evaluation.earlyTicketEligible ? t("vitalsEligible") : t("vitalsAtRisk")}
                </span>
              </div>

              <div className="vitals-bar-wrap" aria-label={`${evaluation.healthPercent}%`}>
                <div
                  className={`vitals-bar-fill ${evaluation.aboveThreshold ? "ok" : "low"}`}
                  style={{ width: `${evaluation.healthPercent}%` }}
                />
                <div
                  className="vitals-threshold-mark"
                  style={{ left: `${threshold}%` }}
                  title={`${t("vitalsThreshold")}: ${threshold}%`}
                />
              </div>

              <div className="vitals-meta">
                <span>
                  {t("vitalsHealth")}: <strong>{evaluation.healthPercent}%</strong> ({t("vitalsThreshold")} ≥{threshold}% · {t("vitalsNeverDies")})
                </span>
                {evaluation.buffRemainingMin !== null && (
                  <span className="vitals-pill buff">⚡ +{evaluation.buffRemainingMin}m</span>
                )}
                {evaluation.crashRemainingMin !== null && (
                  <span className="vitals-pill nerf">💤 -{evaluation.crashRemainingMin}m</span>
                )}
                {crewAvatar && (
                  <span
                    className={`vitals-pill crew ${vitals.crewSplitMinutes > 0 ? "apart" : "together"}`}
                    title={
                      crewAvatar.members_located < 2 ? t("vitalsCrewNeedsLocations") : undefined
                    }
                  >
                    👥{" "}
                    {vitals.crewSplitMinutes > 0
                      ? t("vitalsCrewApartFor").replace("{m}", String(vitals.crewSplitMinutes))
                      : t("vitalsCrewTogetherPill")}
                  </span>
                )}
              </div>
              {crewAvatar && crewAvatar.totals.members_counted > 0 && (
                <div className="vitals-meta vitals-crew-totals">
                  <span>
                    {t("vitalsCrewTotals")
                      .replace("{steps}", crewAvatar.totals.steps.toLocaleString())
                      .replace("{water}", (crewAvatar.totals.water_ml / 1000).toFixed(1))}
                  </span>
                </div>
              )}

              <div className="vitals-actions">
                <button type="button" onClick={drinkWater}>
                  💧 {t("vitalsWaterBtn")}
                </button>
                <button type="button" onClick={eatFood}>
                  🍔 {t("vitalsFoodBtn")} ({vitals.foodPurchasesRecent})
                </button>
                <button type="button" onClick={drinkEnergy}>
                  ⚡ {t("vitalsEnergyBtn")}
                </button>
                <button type="button" onClick={drinkAlcohol}>
                  🍻 {t("vitalsDrinkBtn")}
                </button>
                <button type="button" onClick={() => addSunExposure(45)}>
                  ☀️ {t("vitalsSunBtn")}
                </button>
                <button type="button" onClick={toggleShade}>
                  ⛱️ {vitals.inShade ? t("vitalsShadeBtn") : t("vitalsSunExposeBtn")}
                </button>
                <button type="button" onClick={toggleDehydration}>
                  🏜️ {t("vitalsDryBtn")}
                </button>
                {/* In a crew the apart timer comes from live locations (pill above). */}
                {!crewAvatar && (
                  <button type="button" onClick={toggleCrewSplit}>
                    👥 {vitals.crewSplitMinutes > 30 ? t("vitalsSplitBtn") : t("vitalsTogetherBtn")}
                  </button>
                )}
                <button type="button" onClick={() => advanceTimeMinutes(60)}>
                  ⏩ {t("vitalsSkipHourBtn")}
                </button>
                <button type="button" onClick={resetVitals}>
                  ↺ {t("vitalsResetBtn")}
                </button>
              </div>
            </section>
          </div>
        </main>
        {tabBar}
      </>
    );
  }

  if (activeTab === "crew") {
    return (
      <>
        <div className="crew-alerts">
          <AlertBar />
        </div>
        <CrewPage>
          <RewardsCard storySlide={buildStatusSlide(mascotStatus)} />
        </CrewPage>
        {tabBar}
      </>
    );
  }

  if (activeTab === "wristband") {
    return (
      <>
        <WristbandPage />
        {tabBar}
      </>
    );
  }

  if (activeTab === "map") {
    return (
      <>
        <main className="home map-page">
          <FestivalMap showFriends currentUsername={user?.username} />
        </main>
        {tabBar}
      </>
    );
  }

  const locStatusLabel: Record<typeof locationStatus, string> = {
    idle: t("locIdle"),
    requesting: t("locRequesting"),
    watching: t("locWatching"),
    error: t("locError"),
  };

  return (
    <>
    <main className="home settings">
      <h1 className="page-title">{t("navSettings")}</h1>

      <AccountPanel />

      <StatsPanel />

      <Panel
        tone="mint"
        icon="✅"
        title={t("permSettingsTitle")}
        action={
          <button type="button" className="panel-action" onClick={reopenChecklist}>
            {t("permReview")}
          </button>
        }
      >
        <ul className="perm-summary">
          {PERMISSION_IDS.map((id) => {
            const meta = PERMISSION_META[id];
            const state = permStates[id];
            const label =
              state === "granted"
                ? t("permGranted")
                : state === "denied"
                  ? t("permDenied")
                  : t("permPending");
            return (
              <li key={id}>
                <span>
                  {meta.icon} {t(meta.titleKey)}
                </span>
                <span className={`perm-pill perm-pill-${state}`}>{label}</span>
              </li>
            );
          })}
        </ul>
      </Panel>

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      <details className="devtools">
        <summary>{t("devTools")}</summary>

        <DevStatsPanel />

        <Panel
          tone="mint"
          icon="🔋"
          title={t("battery")}
        action={
          liveBattery && (
            <button
              type="button"
              className="panel-action"
              onClick={() => void logLiveDevice()}
              disabled={!online}
            >
              {t("batteryLogThisDevice")}
            </button>
          )
        }
      >
        {liveBattery && (
          <p className="home-live">
            {t("batteryLive")} <strong>{liveBattery.level}%</strong>{" "}
            {liveBattery.charging ? t("batteryCharging") : t("batteryOnBattery")}
          </p>
        )}

        {!batterySupported() && <p className="muted">{t("batteryUnsupported")}</p>}
        {batteryError && (
          <p className="auth-error" role="alert">
            {batteryError}
          </p>
        )}

        <form className="battery-form" onSubmit={logReading}>
          <label className="field">
            <span>{t("batteryDevice")}</span>
            <input
              value={deviceName}
              onChange={(e) => setDeviceName(e.currentTarget.value)}
              placeholder={t("batteryDevicePlaceholder")}
              maxLength={100}
              required
            />
          </label>

          <label className="field">
            <span>
              {t("batteryLevel")} ({level}%)
            </span>
            <div className="level-inputs">
              <input
                type="range"
                min={0}
                max={100}
                value={level}
                onChange={(e) => setLevel(Number(e.currentTarget.value))}
              />
              <input
                type="number"
                min={0}
                max={100}
                value={level}
                onChange={(e) =>
                  setLevel(Math.max(0, Math.min(100, Number(e.currentTarget.value) || 0)))
                }
              />
            </div>
          </label>

          <label className="field checkbox-field">
            <input
              type="checkbox"
              checked={charging}
              onChange={(e) => setCharging(e.currentTarget.checked)}
            />
            <span>{t("batteryChargingLabel")}</span>
          </label>

          <label className="field">
            <span>{t("batteryNote")}</span>
            <input
              value={note}
              onChange={(e) => setNote(e.currentTarget.value)}
              placeholder={t("batteryNotePlaceholder")}
              maxLength={250}
            />
          </label>

          <button
            type="submit"
            className="auth-submit"
            disabled={!online || !deviceName.trim()}
          >
            {t("batteryLogReading")}
          </button>
        </form>
      </Panel>

      {devices.length > 0 && (
        <Panel tone="sky" icon="📱" title={t("batteryDevices")}>
          <div className="device-grid">
            {devices.map((d) => (
              <div key={d.device_name} className="device-card">
                <div className="device-top">
                  <strong>{d.device_name}</strong>
                  <span>
                    {d.level}% {d.charging ? "⚡" : ""}
                  </span>
                </div>
                <div className="battery-bar">
                  <div
                    className={`battery-fill ${batteryTone(d.level)}`}
                    style={{ width: `${d.level}%` }}
                  />
                </div>
                <small className="muted">
                  {t("batteryUpdated")} {formatTimestamp(d.recorded_at)}
                </small>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <Panel
        tone="lav"
        icon="🕒"
        title={t("batteryHistory")}
        action={
          devices.length > 0 && (
            <select
              aria-label={t("batteryFilter")}
              value={deviceFilter}
              onChange={(e) => setDeviceFilter(e.currentTarget.value)}
            >
              <option value="">{t("batteryAllDevices")}</option>
              {devices.map((d) => (
                <option key={d.device_name} value={d.device_name}>
                  {d.device_name}
                </option>
              ))}
            </select>
          )
        }
      >
        {filteredReadings.length === 0 ? (
          <p className="muted">{t("batteryEmpty")}</p>
        ) : (
          <ul className="reading-list">
            {filteredReadings.map((r) => (
              <li key={r.id} className="reading-item">
                <div className="reading-main">
                  <div className="reading-title">
                    <strong>{r.device_name}</strong>
                    <span className={`badge ${batteryTone(r.level)}`}>
                      {r.level}% {r.charging ? "⚡" : ""}
                    </span>
                    {r.note && <span className="note">{r.note}</span>}
                  </div>
                  <small className="muted">{formatTimestamp(r.recorded_at)}</small>
                </div>
                <button
                  type="button"
                  className="delete-btn"
                  aria-label={`${t("batteryDelete")} ${r.device_name}`}
                  onClick={() => void removeReading(r.id)}
                  disabled={!online}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel tone="peach" icon="📍" title={t("locTitle")}>
        <div className="btn-row">
          <button
            type="button"
            onClick={() => void (isWatching ? stopWatching() : startWatching())}
            disabled={locationStatus === "requesting"}
          >
            {isWatching ? t("locStop") : t("locStart")}
          </button>
          <button
            type="button"
            onClick={() => void refreshOnce()}
            disabled={locationStatus === "requesting"}
          >
            {t("locOnce")}
          </button>
        </div>

        <p className="stat-line">
          {t("locStatus")}: <strong>{locStatusLabel[locationStatus]}</strong>
        </p>

        {locationError && (
          <p className="auth-error" role="alert">
            {locationError}
          </p>
        )}

        {location && (
          <dl className="facts">
            <div>
              <dt>{t("locSource")}</dt>
              <dd>{location.source}</dd>
            </div>
            <div>
              <dt>{t("locLat")}</dt>
              <dd>{location.latitude.toFixed(6)}</dd>
            </div>
            <div>
              <dt>{t("locLon")}</dt>
              <dd>{location.longitude.toFixed(6)}</dd>
            </div>
            <div>
              <dt>{t("locAccuracy")}</dt>
              <dd>{Math.round(location.accuracy)} m</dd>
            </div>
            {location.altitude !== null && (
              <div>
                <dt>{t("locAltitude")}</dt>
                <dd>{location.altitude.toFixed(1)} m</dd>
              </div>
            )}
            {location.speed !== null && (
              <div>
                <dt>{t("locSpeed")}</dt>
                <dd>{location.speed.toFixed(1)} m/s</dd>
              </div>
            )}
            <div>
              <dt>{t("locUpdated")}</dt>
              <dd>{shiftToFestival(location.timestamp).toLocaleTimeString()}</dd>
            </div>
          </dl>
        )}
      </Panel>

      {inTauri && (
        <Panel tone="sun" icon="👟" title={t("stepsTitle")}>
          <p className="stat-big">
            {reading ? reading.steps.toLocaleString() : "—"}
            {reading && (
              <small>
                {t("stepsUpdated")} {shiftToFestival(reading.end).toLocaleTimeString()}
              </small>
            )}
          </p>
          <div className="btn-row">
            <button type="button" onClick={startSteps}>
              {t("stepsStart")}
            </button>
            <button type="button" onClick={stopSteps}>
              {t("stepsStop")}
            </button>
          </div>
          {stepsError && (
            <p className="auth-error" role="alert">
              {stepsError}
            </p>
          )}
        </Panel>
      )}

      <Panel tone="pink" icon="🔔" title={t("notifTitle")}>
        <p className="muted">
          {t("notifReceivingAs")} <strong>{clientId}</strong>
        </p>
        <form
          className="notif-form"
          onSubmit={(e) => {
            e.preventDefault();
            void sendTestNotification();
          }}
        >
          <input
            value={notifTitle}
            onChange={(e) => setNotifTitle(e.currentTarget.value)}
            placeholder={t("notifTitlePlaceholder")}
            aria-label={t("notifTitlePlaceholder")}
          />
          <input
            value={notifBody}
            onChange={(e) => setNotifBody(e.currentTarget.value)}
            placeholder={t("notifBodyPlaceholder")}
            aria-label={t("notifBodyPlaceholder")}
          />
          <button type="submit" disabled={!online}>
            {t("notifSend")}
          </button>
        </form>

        {notifError && (
          <p className="auth-error" role="alert">
            {notifError}
          </p>
        )}

        {notifications.length > 0 && (
          <ul className="bubbles">
            {notifications.map((n) => (
              <li key={n.id}>
                <strong>{n.title}</strong>
                {n.body}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {inTauri && (
        <Panel tone="lav" icon="📵" title={t("phoneTitle")}>
          <p className="muted">{t("phoneIntro")}</p>
          <div className="btn-row">
            <button
              type="button"
              onClick={() => void checkPhoneAccess()}
              disabled={phoneBusy !== null}
            >
              {phoneBusy === "checking" ? t("phoneChecking") : t("phoneCheck")}
            </button>
            {phoneAccess !== "granted" && phoneAccess !== "unsupported" && (
              <button
                type="button"
                onClick={() => void openPhoneAccessSettings()}
                disabled={phoneBusy !== null}
              >
                {phoneBusy === "opening" ? t("phoneOpening") : t("phoneOpen")}
              </button>
            )}
            <button
              type="button"
              onClick={() => void queryTodayPhoneActivity()}
              disabled={phoneBusy !== null || phoneAccess !== "granted"}
            >
              {phoneBusy === "querying" ? t("phoneQuerying") : t("phoneQuery")}
            </button>
          </div>

          {phoneAccess !== null && (
            <p className="stat-line">
              {t("phoneAccessLabel")}: <strong>{describeAccess(phoneAccess, t)}</strong>
            </p>
          )}
          {phoneAccess === "denied" && <p className="muted">{t("phoneAfterEnable")}</p>}

          {phoneError && (
            <p className="auth-error" role="alert">
              {phoneError}
            </p>
          )}

          {phoneActivity && (
            <>
              <p>{describeActivity(phoneActivity, t)}</p>
              {(phoneActivity.status === "available" ||
                phoneActivity.status === "partial") && (
                <>
                  <dl className="facts">
                    <div>
                      <dt>{t("phoneScreenOn")}</dt>
                      <dd>{formatDuration(phoneActivity.interactiveMs)}</dd>
                    </div>
                    <div>
                      <dt>{t("phoneScreenOff")}</dt>
                      <dd>{formatDuration(phoneActivity.nonInteractiveMs)}</dd>
                    </div>
                    <div>
                      <dt>{t("phoneUnknown")}</dt>
                      <dd>{formatDuration(phoneActivity.unknownMs)}</dd>
                    </div>
                  </dl>
                  {phoneActivity.intervals.length > 0 && (
                    <p className="muted">
                      {phoneActivity.intervals.length} {t("phoneIntervals")}{" "}
                      {shiftToFestival(
                        phoneActivity.intervals[phoneActivity.intervals.length - 1].endMs,
                      ).toLocaleTimeString()}
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </Panel>
      )}
      </details>
    </main>
    {tabBar}
    </>
  );
}

export default App;
