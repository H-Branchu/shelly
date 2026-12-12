import {
  ApiError,
  NetworkError,
  STORAGE_PREFIX,
  type AlertRequest,
  type AlertResult,
} from "../api";

/**
 * Alerts wait here until the server has them. Festival signal comes and goes,
 * so a tap with no signal is kept on the phone and sent by itself as soon as
 * there's a connection, even after the app was closed and reopened.
 * The server recognises retries by the alert id, so nothing is sent twice.
 */
export const OUTBOX_KEY = `${STORAGE_PREFIX}alerts.outbox`;

/** The server drops even an SOS after 2 hours; no point keeping it longer. */
export const GIVE_UP_AFTER_MS = 2 * 60 * 60 * 1000;

export type QueuedAlert = AlertRequest & { attempts: number; next_try_at: number };

export type OutboxEvent =
  | { type: "result"; alert: QueuedAlert; result: AlertResult }
  /** Couldn't reach the server; it stays queued and is retried. */
  | { type: "waiting"; alert: QueuedAlert }
  /** The server refused it (e.g. you're not in a crew); retrying won't help. */
  | { type: "failed"; alert: QueuedAlert; error: unknown }
  /** It never got through and is no longer useful. */
  | { type: "expired"; alert: QueuedAlert };

type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

/** 2 s, 4 s, 8 s, 16 s, then every 30 s: quick while signal flickers, light on the battery after. */
export function retryDelay(attempts: number): number {
  return Math.min(30_000, 2000 * 2 ** Math.max(0, attempts - 1));
}

export function isRetryable(err: unknown): boolean {
  if (err instanceof NetworkError) return true;
  if (err instanceof ApiError) return err.status >= 500 || err.status === 429 || err.status === 408;
  return false;
}

export function createOutbox(deps: {
  send: (alert: AlertRequest) => Promise<AlertResult>;
  storage: KeyValueStore;
  onEvent: (event: OutboxEvent) => void;
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  let flushing = false;
  let again = false;

  function load(): QueuedAlert[] {
    try {
      const value: unknown = JSON.parse(deps.storage.getItem(OUTBOX_KEY) ?? "[]");
      return Array.isArray(value) ? (value as QueuedAlert[]) : [];
    } catch {
      return [];
    }
  }
  function save(queue: QueuedAlert[]) {
    deps.storage.setItem(OUTBOX_KEY, JSON.stringify(queue));
  }
  // Always re-read before writing: an alert may have been added mid-flush.
  function remove(id: string) {
    save(load().filter((a) => a.id !== id));
  }
  function update(id: string, patch: Partial<QueuedAlert>) {
    save(load().map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }

  /** Try every alert that's due (all of them with `force`, e.g. when signal comes back). */
  async function flush(force = false): Promise<void> {
    if (flushing) {
      again = true;
      return;
    }
    flushing = true;
    try {
      do {
        again = false;
        for (const alert of load()) {
          if (!force && alert.next_try_at > now()) continue;
          if (now() - Date.parse(alert.pressed_at) > GIVE_UP_AFTER_MS) {
            remove(alert.id);
            deps.onEvent({ type: "expired", alert });
            continue;
          }
          const { attempts, next_try_at: _, ...request } = alert;
          try {
            const result = await deps.send(request);
            remove(alert.id);
            deps.onEvent({ type: "result", alert, result });
          } catch (error) {
            if (isRetryable(error)) {
              const tries = attempts + 1;
              update(alert.id, { attempts: tries, next_try_at: now() + retryDelay(tries) });
              deps.onEvent({ type: "waiting", alert });
            } else {
              remove(alert.id);
              deps.onEvent({ type: "failed", alert, error });
            }
          }
        }
        force = false;
      } while (again);
    } finally {
      flushing = false;
    }
  }

  return {
    add(request: AlertRequest): Promise<void> {
      save([...load(), { ...request, attempts: 0, next_try_at: 0 }]);
      return flush();
    },
    flush,
    pending: () => load().length,
  };
}
