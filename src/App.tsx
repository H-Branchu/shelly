import { useCallback, useEffect, useState } from "react";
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
import { api, type Greeting, type NotificationItem } from "./api";
import { useAuth } from "./auth/AuthContext";
import { ensureNotificationPermission, startNotificationPolling } from "./notifications";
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
  // Notifications are private to the logged-in account (AuthGate guarantees a user).
  const clientId = user?.username ?? "";
  const [name, setName] = useState("");
  const [greetings, setGreetings] = useState<Greeting[]>([]);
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
    } catch (e) {
      setOnline(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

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

  return (
    <main className="container">
      <h1>Welcome to Tauri + React</h1>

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

      <section aria-label="Live Location" style={{ marginTop: "2rem" }}>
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
        <>
          <h2>Steps today</h2>
          <p>
            {reading
              ? `${reading.steps} (updated ${new Date(reading.end).toLocaleTimeString()})`
              : "—"}
          </p>
          <button onClick={startSteps}>Start tracking (every 5 min)</button>
          <button onClick={stopSteps}>Stop tracking</button>
          {stepsError && <p>{stepsError}</p>}
        </>
      )}

      <section aria-label="Notifications" style={{ marginTop: "2rem" }}>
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
        <section aria-label="Phone Activity" style={{ marginTop: "2rem" }}>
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
