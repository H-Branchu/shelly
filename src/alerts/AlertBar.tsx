import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, alertsApi, type AlertKind } from "../api";
import { useLang, type StringKey } from "../auth/i18n";
import { shiftToFestival } from "../clock";
import { ensureNotificationPermission } from "../notifications";
import { SosIcon, SpotIcon, StageIcon, WaterIcon } from "./icons";
import { createOutbox, type OutboxEvent } from "./outbox";
import {
  callEmergency,
  locateForSos,
  mapsLink,
  newAlertId,
  notificationsNeedPermission,
  openSms,
  refreshLastLocation,
} from "./platform";
import "./alerts.css";

// `short` is what fits on the button; `label` is the full name (read out by screen readers).
const BUTTONS: {
  kind: AlertKind;
  icon: ReactNode;
  short: StringKey;
  label: StringKey;
  sms: StringKey;
}[] = [
  {
    kind: "sos",
    icon: <SosIcon />,
    short: "alertShortSos",
    label: "alertSos",
    sms: "smsSos",
  },
  {
    kind: "water",
    icon: <WaterIcon />,
    short: "alertShortWater",
    label: "alertWater",
    sms: "smsWater",
  },
  {
    kind: "on_stage",
    icon: <StageIcon />,
    short: "alertShortStage",
    label: "alertOnStage",
    sms: "smsOnStage",
  },
  {
    kind: "meet_up",
    icon: <SpotIcon />,
    short: "alertShortMeet",
    label: "alertMeetUp",
    sms: "smsMeetUp",
  },
];
// Location only goes with an SOS (same rule as the server).
const SHARES_LOCATION = new Set<AlertKind>(["sos"]);
// Holding SOS for this long sends it, so it can't go off from a pocket or a stray tap.
const SOS_HOLD_MS = 1500;
const RETRY_CHECK_MS = 5000;
const STATUS_VISIBLE_MS = 5000;
// How often to quietly update the last known location while the app is open.
const LAST_LOCATION_EVERY_MS = 5 * 60_000;
// A location older than this is sent as "last known", with its time.
const STALE_LOCATION_MS = 2 * 60_000;

type Status =
  | {
      type:
        | "locating"
        | "sending"
        | "queued"
        | "duplicate"
        | "expired"
        | "noCrew"
        | "error"
        | "holdHint";
    }
  | { type: "sent"; to: number };

function statusFor(event: OutboxEvent): Status {
  switch (event.type) {
    case "result":
      if (event.result.status === "sent")
        return { type: "sent", to: event.result.sent_to };
      return { type: event.result.status };
    case "waiting":
      return { type: "queued" };
    case "expired":
      return { type: "expired" };
    case "failed":
      return event.error instanceof ApiError && event.error.status === 404
        ? { type: "noCrew" }
        : { type: "error" };
  }
}

/**
 * Four buttons that notify everyone else in your crew. Shown on every screen.
 * One-way on purpose: no replies, just "your crew got it".
 */
export function AlertBar() {
  const { t } = useLang();
  const [status, setStatus] = useState<Status | null>(null);
  const [pending, setPending] = useState(0);
  const [lastKind, setLastKind] = useState<AlertKind | null>(null);
  const [smsText, setSmsText] = useState("");
  const [askNotif, setAskNotif] = useState(notificationsNeedPermission);

  const outbox = useMemo(
    () =>
      createOutbox({
        send: alertsApi.send,
        storage: localStorage,
        onEvent: (event) => setStatus(statusFor(event)),
      }),
    [],
  );

  // Keep retrying queued alerts: on a timer, the moment the phone says it's
  // back online, and when the app comes back to the front.
  useEffect(() => {
    const tick = (force: boolean) =>
      void outbox.flush(force).finally(() => setPending(outbox.pending()));
    tick(true);
    const timer = window.setInterval(() => tick(false), RETRY_CHECK_MS);
    const now = () => tick(true);
    const onVisible = () => document.visibilityState === "visible" && now();
    window.addEventListener("online", now);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", now);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [outbox]);

  useEffect(() => {
    void refreshLastLocation();
    const timer = window.setInterval(
      () => void refreshLastLocation(),
      LAST_LOCATION_EVERY_MS,
    );
    return () => window.clearInterval(timer);
  }, []);

  // "Sent" has been read after a few seconds; clear it off Shelly. Problems
  // (no signal, not sent) stay until something changes.
  useEffect(() => {
    if (
      status?.type !== "sent" &&
      status?.type !== "duplicate" &&
      status?.type !== "holdHint"
    )
      return;
    const timer = window.setTimeout(() => setStatus(null), STATUS_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function send(kind: AlertKind, sms: StringKey) {
    // This tap is the browser's chance to ask, so you also receive your crew's alerts.
    if (askNotif)
      void ensureNotificationPermission().then(() => setAskNotif(false));
    const pressed_at = new Date().toISOString();
    setLastKind(kind);
    let where = null;
    if (SHARES_LOCATION.has(kind)) {
      setStatus({ type: "locating" });
      where = await locateForSos();
    }
    let text = t(sms);
    if (where) {
      const stale = Date.now() - where.at > STALE_LOCATION_MS;
      const when = shiftToFestival(where.at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      text += `\n${stale ? `${t("smsLastSeen")} ${when}: ` : ""}${mapsLink(where)}`;
    }
    setSmsText(text);
    setStatus({ type: "sending" });
    await outbox.add({
      id: newAlertId(),
      kind,
      pressed_at,
      ...(where && {
        latitude: where.latitude,
        longitude: where.longitude,
        accuracy_m: where.accuracy_m,
        located_at: new Date(where.at).toISOString(),
      }),
    });
    setPending(outbox.pending());
  }

  const message = (() => {
    if (!status) return null;
    switch (status.type) {
      case "holdHint":
        return t("alertSosHold");
      case "locating":
        return t("alertLocating");
      case "sending":
        return t("alertSending");
      case "sent":
        return status.to === 0
          ? t("alertAlone")
          : `${t("alertSent")} · ${status.to} ${t(status.to === 1 ? "alertFriend" : "alertFriends")}`;
      case "queued":
        return t("alertQueued");
      case "duplicate":
        return t("alertDuplicate");
      case "expired":
        return t("alertExpired");
      case "noCrew":
        return t("alertNoCrew");
      case "error":
        return t("errGeneric");
    }
  })();
  const stuck = status?.type === "queued" || status?.type === "error";

  return (
    <section className="alerts" aria-label={t("alertsLabel")}>
      <div className="alerts-buttons">
        {BUTTONS.map(({ kind, icon, short, label, sms }) =>
          kind === "sos" ? (
            <HoldButton
              key={kind}
              className="alert-btn alert-sos"
              holdMs={SOS_HOLD_MS}
              onHeld={() => void send(kind, sms)}
              onTooShort={() => setStatus({ type: "holdHint" })}
              hint={t("alertSosHold")}
              icon={icon}
              label={t(short)}
            />
          ) : (
            <button
              key={kind}
              type="button"
              className="alert-btn"
              aria-label={t(label)}
              onClick={() => void send(kind, sms)}
            >
              {icon}
              <span>{t(short)}</span>
            </button>
          ),
        )}
      </div>

      {/* Kept apart from the buttons so it can float above them on Home:
          the buttons never move under your finger. */}
      <div className="alerts-feedback">
        {message && (
          <p className={`alerts-status alerts-${status?.type}`} role="status">
            {message}
            {pending > 1 && ` (${pending} ${t("alertWaiting")})`}
          </p>
        )}
        {(stuck || lastKind === "sos") && (
          <div className="alerts-extra">
            {stuck && smsText && (
              <button type="button" onClick={() => void openSms(smsText)}>
                💬 {t("alertSms")}
              </button>
            )}
            {lastKind === "sos" && (
              <button
                type="button"
                className="alerts-112"
                onClick={() => void callEmergency()}
              >
                📞 {t("alertCall112")}
              </button>
            )}
          </div>
        )}
        {askNotif && (
          <button
            type="button"
            className="alerts-notif"
            onClick={() =>
              void ensureNotificationPermission().then(() => setAskNotif(false))
            }
          >
            🔔 {t("alertNotifOn")}
          </button>
        )}
      </div>
    </section>
  );
}

/** A button that only fires after being held down (mouse, touch, or Enter/Space). */
function HoldButton(props: {
  className: string;
  holdMs: number;
  onHeld: () => void;
  /** Let go too soon: say that it needs holding. */
  onTooShort: () => void;
  hint: string;
  icon: ReactNode;
  label: string;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | null>(null);

  function start() {
    if (timer.current !== null) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setHolding(false);
      props.onHeld();
    }, props.holdMs);
  }
  function cancel() {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }
  useEffect(() => cancel, []);

  return (
    <button
      type="button"
      className={`${props.className}${holding ? " holding" : ""}`}
      style={{ "--hold-ms": `${props.holdMs}ms` } as React.CSSProperties}
      aria-description={props.hint}
      onPointerDown={start}
      onPointerUp={() => {
        if (timer.current !== null) props.onTooShort();
        cancel();
      }}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => (e.key === "Enter" || e.key === " ") && cancel()}
    >
      <span className="alert-hold" aria-hidden />
      {props.icon}
      <span>{props.label}</span>
    </button>
  );
}
