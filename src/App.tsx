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
import reactLogo from "./assets/react.svg";
import { api, type BatteryReading, type Greeting, type NotificationItem } from "./api";
import { useAuth } from "./auth/AuthContext";
import { useLang } from "./auth/i18n";
import { batterySupported, batteryTone, watchBattery, type BatterySnapshot } from "./battery";
import { ensureNotificationPermission, startNotificationPolling } from "./notifications";
import { ShellyStudio } from "./pages/ShellyStudio";
import {
  checkPhoneActivityAccess,
  openPhoneActivityAccessSettings,
  queryPhoneActivity,
  type AccessStatus,
  type ActivityResult,
} from "./phoneActivity";
import { useLiveLocation } from "./useLiveLocation";
import "./App.css";

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0 ? `${hours}h ${remainder}m` : `${remainder}m`;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function describeAccess(status: AccessStatus): string {
  switch (status) {
    case "granted":
      return "granted";
    case "denied":
      return "denied — open Android Settings to grant it";
    case "unsupported":
      return "unsupported on this device (Android 9 or newer is required)";
    case "unavailable":
      return "unavailable";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

function describeActivity(result: ActivityResult): string {
  switch (result.status) {
    case "available":
      return "Screen activity history is available for today.";
    case "partial":
      return "Screen activity history is partial for today (some intervals are unknown).";
    case "permission_denied":
      return "Usage Access is denied. Open Android Settings and grant Shelly Usage Access.";
    case "history_unavailable":
      return "No usable screen activity history for today. Android may have purged it, the profile may be locked, or the device rebooted.";
    case "unsupported":
      return "Phone activity is not supported on this device (Android 9 or newer is required).";
    case "unavailable":
      return "Phone activity is unavailable right now.";
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
}

function App() {
  const { user } = useAuth();
  const { t } = useLang();
  // Notifications are private to the logged-in account (AuthGate guarantees a user).
  const clientId = user?.username ?? "";
  const [page, setPage] = useState<"home" | "shelly">("home");
  const [name, setName] = useState("");
  const [greetings, setGreetings] = useState<Greeting[]>([]);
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

  const refresh = useCallback(async () => {
    try {
      await api.health();
      setGreetings(await api.listGreetings());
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
      await requestPermission();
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
        setPhoneError("Could not open Android's Usage Access settings.");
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

  async function greet() {
    if (!name.trim()) return;
    try {
      await api.createGreeting(name.trim());
      setName("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (page === "shelly") {
    return <ShellyStudio onBack={() => setPage("home")} />;
  }

  return (
    <main className="container">
      <h1>Welcome to Tauri + React</h1>

      <div className="row" style={{ marginBottom: "1rem" }}>
        <a
          href="#shelly"
          onClick={(e) => {
            e.preventDefault();
            setPage("shelly");
          }}
        >
          🐚 Open Shelly Mascot Studio →
        </a>
      </div>

      <div className="row">
        <a href="https://vite.dev" target="_blank">
          <img src="/vite.svg" className="logo vite" alt="Vite logo" />
        </a>
        <a href="https://tauri.app" target="_blank">
          <img src="/tauri.svg" className="logo tauri" alt="Tauri logo" />
        </a>
        <a href="https://react.dev" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>

      <p>
        Backend:{" "}
        {online === null ? "checking…" : online ? "connected ✅" : "offline ❌"}
      </p>

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          greet();
        }}
      >
        <input
          id="greet-input"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Enter a name..."
        />
        <button type="submit" disabled={!online}>
          Greet
        </button>
      </form>

      {error && <p role="alert">{error}</p>}

      <ul className="greetings">
        {greetings.map((g) => (
          <li key={g.id}>{g.message}</li>
        ))}
      </ul>

      <section className="card" aria-label={t("battery")}>
        <div className="section-header">
          <h2>{t("battery")}</h2>
          {liveBattery && (
            <div className="live-pill">
              <span>
                {t("batteryLive")} <strong>{liveBattery.level}%</strong>{" "}
                {liveBattery.charging ? t("batteryCharging") : t("batteryOnBattery")}
              </span>
              <button type="button" onClick={() => void logLiveDevice()} disabled={!online}>
                {t("batteryLogThisDevice")}
              </button>
            </div>
          )}
        </div>

        {!batterySupported() && <p className="muted">{t("batteryUnsupported")}</p>}
        {batteryError && (
          <p className="error-banner" role="alert">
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

          <button type="submit" disabled={!online || !deviceName.trim()}>
            {t("batteryLogReading")}
          </button>
        </form>
      </section>

      {devices.length > 0 && (
        <section className="card" aria-label={t("batteryDevices")}>
          <h2>{t("batteryDevices")}</h2>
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
        </section>
      )}

      <section className="card" aria-label={t("batteryHistory")}>
        <div className="section-header">
          <h2>{t("batteryHistory")}</h2>
          {devices.length > 0 && (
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
          )}
        </div>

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
      </section>

      <section className="card" aria-label="Live Location">
        <h2>Live Location</h2>
        <div className="row" style={{ gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => void (isWatching ? stopWatching() : startWatching())}
            disabled={locationStatus === "requesting"}
          >
            {isWatching ? "Stop Tracking" : "Start Live Tracking"}
          </button>
          <button
            type="button"
            onClick={() => void refreshOnce()}
            disabled={locationStatus === "requesting"}
          >
            Get Current Location
          </button>
        </div>

        <p>Status: {locationStatus}</p>

        {locationError && <p role="alert">{locationError}</p>}

        {location && (
          <div>
            <p>
              Source: {location.source} | Lat: {location.latitude.toFixed(6)}, Lon:{" "}
              {location.longitude.toFixed(6)}
            </p>
            <p>
              Accuracy: {Math.round(location.accuracy)} m
              {location.altitude !== null ? ` | Altitude: ${location.altitude.toFixed(1)} m` : ""}
              {location.speed !== null ? ` | Speed: ${location.speed.toFixed(1)} m/s` : ""}
            </p>
            <p>Updated: {new Date(location.timestamp).toLocaleTimeString()}</p>
          </div>
        )}
      </section>

      {inTauri && (
        <section className="card" aria-label="Steps">
          <h2>Steps today</h2>
          <p>
            {reading
              ? `${reading.steps} (updated ${new Date(reading.end).toLocaleTimeString()})`
              : "—"}
          </p>
          <div className="row" style={{ gap: "0.5rem" }}>
            <button onClick={startSteps}>Start tracking (every 5 min)</button>
            <button onClick={stopSteps}>Stop tracking</button>
          </div>
          {stepsError && <p>{stepsError}</p>}
        </section>
      )}

      <section className="card" aria-label="Notifications">
        <h2>Notifications</h2>
        <p>
          Receiving as <strong>{clientId}</strong>
        </p>
        <form
          className="row"
          style={{ gap: "0.5rem", flexWrap: "wrap" }}
          onSubmit={(e) => {
            e.preventDefault();
            void sendTestNotification();
          }}
        >
          <input
            value={notifTitle}
            onChange={(e) => setNotifTitle(e.currentTarget.value)}
            placeholder="Title..."
            aria-label="Notification title"
          />
          <input
            value={notifBody}
            onChange={(e) => setNotifBody(e.currentTarget.value)}
            placeholder="Message..."
            aria-label="Notification message"
          />
          <button type="submit" disabled={!online}>
            Send Notification
          </button>
        </form>

        {notifError && <p role="alert">{notifError}</p>}

        {notifications.length > 0 && (
          <ul className="greetings">
            {notifications.map((n) => (
              <li key={n.id}>
                <strong>{n.title}</strong>: {n.body}
              </li>
            ))}
          </ul>
        )}
      </section>

      {inTauri && (
        <section className="card" aria-label="Phone Activity">
          <h2>Phone Activity</h2>
          <p>
            Screen on/off time from Android Usage Access. No app names or identifiers are
            read.
          </p>
          <div className="row" style={{ gap: "0.5rem" }}>
            <button
              type="button"
              onClick={() => void checkPhoneAccess()}
              disabled={phoneBusy !== null}
            >
              {phoneBusy === "checking" ? "Checking…" : "Check Usage Access"}
            </button>
            {phoneAccess !== "granted" && phoneAccess !== "unsupported" && (
              <button
                type="button"
                onClick={() => void openPhoneAccessSettings()}
                disabled={phoneBusy !== null}
              >
                {phoneBusy === "opening" ? "Opening…" : "Open Usage Access settings"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void queryTodayPhoneActivity()}
              disabled={phoneBusy !== null || phoneAccess !== "granted"}
            >
              {phoneBusy === "querying" ? "Querying…" : "Query today's usage"}
            </button>
          </div>

          {phoneAccess !== null && <p>Usage Access: {describeAccess(phoneAccess)}</p>}
          {phoneAccess === "denied" && (
            <p>
              After enabling Shelly in Usage Access, return here and press “Check Usage
              Access” again.
            </p>
          )}

          {phoneError && <p role="alert">{phoneError}</p>}

          {phoneActivity && (
            <div>
              <p>{describeActivity(phoneActivity)}</p>
              {(phoneActivity.status === "available" ||
                phoneActivity.status === "partial") && (
                <>
                  <p>
                    Screen-on: {formatDuration(phoneActivity.interactiveMs)} | Screen-off:{" "}
                    {formatDuration(phoneActivity.nonInteractiveMs)} | Unknown:{" "}
                    {formatDuration(phoneActivity.unknownMs)}
                  </p>
                  {phoneActivity.intervals.length > 0 && (
                    <p>
                      {phoneActivity.intervals.length} intervals, last ending at{" "}
                      {new Date(
                        phoneActivity.intervals[phoneActivity.intervals.length - 1].endMs,
                      ).toLocaleTimeString()}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export default App;
