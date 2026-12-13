import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { onStepsUpdated, type StepsReading } from "tauri-plugin-steps-api";
import { rewardsApi } from "./api";
import { AlertBar } from "./alerts/AlertBar";
import { useAuth } from "./auth/AuthContext";
import { festivalDate } from "./clock";
import { useClockOffset } from "./god/useClock";
import { usePins } from "./god/usePins";
import { useLang, type StringKey } from "./auth/i18n";
import { batterySupported, batteryTone, watchBattery, type BatterySnapshot } from "./battery";
import { startNotificationPolling } from "./notifications";
import { BatteryIcon, BoltIcon, AstroMark, StepsIcon, TargetIcon } from "./ui/icons";
import { AndroidDownloadLink } from "./download/AndroidDownloadLink";
import { CrewPage } from "./crew/CrewPage";
import { CrewSetup } from "./crew/CrewSetup";
import { useCrew } from "./crew/CrewContext";
import { AccountPanel } from "./auth/AccountPanel";
import { StatsPanel } from "./stats/StatsPanel";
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
import { myStoryDays, recordStoryShare, selectStoryUser } from "./rewards/storyFake";
import { isWrappedUnlocked, WRAPPED_PREVIEW } from "./share/wrappedGate";
import type { MascotStatus } from "./share/types";
import { ShellyStudio } from "./pages/ShellyStudio";
import { WardrobePage } from "./pages/WardrobePage";
import { selectOutfitUser, useOutfit } from "./shelly/outfit";
import { AstroStage } from "./astro/AstroStage";
import { useAvatarVitals } from "./shelly/useAvatarVitals";
import { Clock } from "./ui/Clock";
import { Panel } from "./ui/Panel";
import {
  CrewIcon,
  MapIcon,
  SettingsIcon,
  PlanetIcon,
  TabBar,
  TicketIcon,
  type TabItem,
} from "./ui/TabBar";
import { FestivalMap } from "./map/FestivalMap";
import { WristbandPage } from "./wristband/WristbandPage";
import "./App.css";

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
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const outfit = useOutfit();
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [liveBattery, setLiveBattery] = useState<BatterySnapshot | null>(null);
  const [reading, setReading] = useState<StepsReading | null>(null);
  const inTauri = isTauri();
  const {
    vitals,
    evaluation,
    activeAction,
    threshold,
    crewAvatar,
  } = useAvatarVitals({ inCrew: Boolean(user && crew), online: netOnline });
  // Refreshed whenever Wrapped opens; cached for offline.
  const syncedStats = useSyncedStats(wrappedOpen);

  // Daily goals (#39): the crew's average health for the day wins sponsor rewards.
  // In a crew every phone draws the same shared Shelly (#38), so they all report
  // the same health.
  const inCrew = Boolean(user && crew);
  useReportHealth(inCrew ? evaluation.healthPercent : null);
  const { rewards } = useRewards(inCrew);
  const goalToday = todaysGoal(rewards);
  useEffect(() => clearRewards(), [user?.id, crew?.id]);
  useEffect(() => {
    selectStoryUser(user?.id ?? null);
    selectOutfitUser(user?.id ?? null);
  }, [user?.id]);
  const onStatusShared = () => {
    recordStoryShare(rewards?.current_day ?? 0, rewards?.festival_days ?? 5, myStoryDays(rewards, user?.id));
    if (inCrew) void rewardsApi.storyShared().then(setRewards, () => {});
  };

  useEffect(() => {
    // Firefox and iOS Safari have no Battery Status API; the home chip just hides.
    if (!batterySupported()) return;

    let disposed = false;
    let stop: (() => void) | null = null;

    watchBattery((snapshot) => {
      if (!disposed) setLiveBattery(snapshot);
    })
      .then((off) => {
        if (disposed) off();
        else stop = off;
      })
      .catch(() => {
        // No battery chip on Home; nothing else depends on it.
      });

    return () => {
      disposed = true;
      stop?.();
    };
  }, []);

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
        .catch(() => {
          // Steps are optional on Home; the chip just stays hidden.
        });
    };

    track(onStepsUpdated(setReading));

    return () => {
      disposed = true;
      unlisteners.forEach((off) => off());
    };
  }, [inTauri]);

  useEffect(() => {
    // Start polling even while `online` is false: the poller swallows network
    // errors and starts delivering as soon as the backend comes back.
    if (!clientId) return;
    return startNotificationPolling(clientId);
  }, [clientId]);

  if (studioOpen) {
    return <ShellyStudio onBack={() => setStudioOpen(false)} />;
  }

  if (wardrobeOpen) {
    return <WardrobePage state={evaluation.baseState} onBack={() => setWardrobeOpen(false)} />;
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
    { id: "home", label: t("navHome"), icon: <PlanetIcon />, tone: "peach" },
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
          {/* The phone-status-bar band: time, Shelly's HP, battery, goal and
              steps live at the very top of the screen, in their own strip
              instead of floating over the scene art (issue #88). */}
          <header className="home-statusbar">
            <Clock />
            <span className="home-chips">
              <span
                className={`chip ${evaluation.aboveThreshold ? "chip-high" : "chip-low"}`}
              >
                <AstroMark /> {evaluation.healthPercent}%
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
                  <TargetIcon /> {goalToday.average === null ? "—" : Math.round(goalToday.average)}/{goalToday.goal}%
                </button>
              )}
              {liveBattery && (
                <span className={`chip chip-${batteryTone(liveBattery.level)}`}>
                  {liveBattery.charging ? <BoltIcon /> : <BatteryIcon />} {liveBattery.level}%
                </span>
              )}
              {(pins.steps ?? reading?.steps) !== undefined && (
                <span className="chip">
                  <StepsIcon /> {(pins.steps ?? reading?.steps ?? 0).toLocaleString()}
                </span>
              )}
            </span>
            {/* Web only: the native app is the real Shelly (offline map, steps). */}
            {!inTauri && <AndroidDownloadLink className="dl-corner" />}
          </header>
          <AstroStage fill state={evaluation.baseState} action={activeAction} wardrobe={outfit} />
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
                  {t("navWrapped")}
                </button>
              )}
              <ShareStoryButton
                slide={buildStatusSlide(mascotStatus)}
                label="shareStatus"
                compact
                onShared={onStatusShared}
              />
              <button type="button" className="home-pill" onClick={() => setWardrobeOpen(true)}>
                {t("wardrobeOpen")}
              </button>
            </div>

            <section className="home-vitals-dock" aria-label={t("vitalsHealth")}>
              <div className="vitals-head">
                <strong>{t(statusKey)}</strong>
                <span
                  className={`vitals-ticket ${evaluation.earlyTicketEligible ? "ok" : "warn"}`}
                >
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
                  <span className="vitals-pill buff">+{evaluation.buffRemainingMin}m</span>
                )}
                {evaluation.crashRemainingMin !== null && (
                  <span className="vitals-pill nerf">-{evaluation.crashRemainingMin}m</span>
                )}
                {crewAvatar && (
                  <span
                    className={`vitals-pill crew ${vitals.crewSplitMinutes > 0 ? "apart" : "together"}`}
                    title={
                      crewAvatar.members_located < 2 ? t("vitalsCrewNeedsLocations") : undefined
                    }
                  >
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

  return (
    <>
    <main className="home settings">
      <h1 className="page-title">{t("navSettings")}</h1>

      <AccountPanel />

      <StatsPanel />

      <Panel
        tone="mint"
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
                  {t(meta.titleKey)}
                </span>
                <span className={`perm-pill perm-pill-${state}`}>{label}</span>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel tone="lav" title={t("devToolsTitle")}>
        <button type="button" className="home-pill" onClick={() => setStudioOpen(true)}>
          {t("openStudio")}
        </button>
      </Panel>
    </main>
    {tabBar}
    </>
  );
}

export default App;
