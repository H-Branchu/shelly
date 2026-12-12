import { describe, expect, test } from "bun:test";
import type { AlertRequest, AlertResult } from "../src/api";
import type { OutboxEvent } from "../src/alerts/outbox";

// src/api.ts looks at `window` when it loads; tests have none.
(globalThis as { window?: unknown }).window ??= globalThis;
const { ApiError, NetworkError } = await import("../src/api");
const { GIVE_UP_AFTER_MS, OUTBOX_KEY, createOutbox, isRetryable, retryDelay } = await import(
  "../src/alerts/outbox"
);

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

const T0 = Date.parse("2026-07-03T20:00:00Z");

function alert(id: string, minutesAgo = 0): AlertRequest {
  return { id, kind: "water", pressed_at: new Date(T0 - minutesAgo * 60_000).toISOString() };
}

function ok(a: AlertRequest): AlertResult {
  return { ...a, status: "sent", sent_to: 2, sent_at: a.pressed_at };
}

function setup(send: (a: AlertRequest) => Promise<AlertResult>) {
  const storage = memoryStorage();
  const events: OutboxEvent[] = [];
  let clock = T0;
  const outbox = createOutbox({ send, storage, onEvent: (e) => events.push(e), now: () => clock });
  return { outbox, storage, events, advance: (ms: number) => (clock += ms) };
}

describe("alert outbox", () => {
  test("sends right away when there's signal", async () => {
    const sent: string[] = [];
    const { outbox, events } = setup(async (a) => (sent.push(a.id), ok(a)));
    await outbox.add(alert("a1"));
    expect(sent).toEqual(["a1"]);
    expect(outbox.pending()).toBe(0);
    expect(events.map((e) => e.type)).toEqual(["result"]);
  });

  test("keeps it on the phone with no signal and sends it when signal is back", async () => {
    let online = false;
    const sent: string[] = [];
    const { outbox, events, advance } = setup(async (a) => {
      if (!online) throw new NetworkError("network");
      sent.push(a.id);
      return ok(a);
    });

    await outbox.add(alert("a1"));
    expect(outbox.pending()).toBe(1);
    expect(events.at(-1)?.type).toBe("waiting");

    online = true;
    await outbox.flush(); // not due yet: waits for the retry delay
    expect(sent).toEqual([]);
    advance(retryDelay(1));
    await outbox.flush();
    expect(sent).toEqual(["a1"]);
    expect(outbox.pending()).toBe(0);
  });

  test("'back online' retries at once, without waiting for the delay", async () => {
    let online = false;
    const { outbox } = setup(async (a) => {
      if (!online) throw new NetworkError("network");
      return ok(a);
    });
    await outbox.add(alert("a1"));
    online = true;
    await outbox.flush(true);
    expect(outbox.pending()).toBe(0);
  });

  test("sends the same id every time, so the server can ignore repeats", async () => {
    const ids: string[] = [];
    let fail = 2;
    const { outbox, advance } = setup(async (a) => {
      ids.push(a.id);
      if (fail-- > 0) throw new ApiError(503, "down");
      return ok(a);
    });
    await outbox.add(alert("same-id"));
    for (let i = 1; i <= 3; i++) {
      advance(retryDelay(i));
      await outbox.flush();
    }
    expect(ids).toEqual(["same-id", "same-id", "same-id"]);
  });

  test("doesn't send queue bookkeeping to the server", async () => {
    let body: object | null = null;
    const { outbox } = setup(async (a) => ((body = a), ok(a)));
    await outbox.add(alert("a1"));
    expect(Object.keys(body!).sort()).toEqual(["id", "kind", "pressed_at"]);
  });

  test("drops an alert the server refuses (retrying can't fix it)", async () => {
    const { outbox, events } = setup(async () => {
      throw new ApiError(404, "You're not in a crew");
    });
    await outbox.add(alert("a1"));
    expect(outbox.pending()).toBe(0);
    expect(events.at(-1)?.type).toBe("failed");
  });

  test("gives up on alerts older than the longest server expiry", async () => {
    const sent: string[] = [];
    const { outbox, storage, events } = setup(async (a) => (sent.push(a.id), ok(a)));
    const old = { ...alert("old", GIVE_UP_AFTER_MS / 60_000 + 1), attempts: 9, next_try_at: 0 };
    storage.setItem(OUTBOX_KEY, JSON.stringify([old]));
    await outbox.flush();
    expect(sent).toEqual([]);
    expect(events.at(-1)?.type).toBe("expired");
  });

  test("survives the app being closed: the queue is read back from storage", async () => {
    const storage = memoryStorage();
    const offline = createOutbox({
      send: async () => {
        throw new NetworkError("network");
      },
      storage,
      onEvent: () => {},
      now: () => T0,
    });
    await offline.add(alert("a1"));

    const sent: string[] = [];
    const reopened = createOutbox({
      send: async (a) => (sent.push(a.id), ok(a)),
      storage,
      onEvent: () => {},
      now: () => T0,
    });
    await reopened.flush(true);
    expect(sent).toEqual(["a1"]);
  });

  test("an alert added while sending isn't lost", async () => {
    const sent: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const { outbox } = setup(async (a) => {
      if (a.id === "first") await gate;
      sent.push(a.id);
      return ok(a);
    });
    const first = outbox.add(alert("first"));
    const second = outbox.add(alert("second"));
    release();
    await Promise.all([first, second]);
    expect(sent.sort()).toEqual(["first", "second"]);
    expect(outbox.pending()).toBe(0);
  });

  test("ignores a corrupted queue instead of crashing", async () => {
    const { outbox, storage } = setup(async (a) => ok(a));
    storage.setItem(OUTBOX_KEY, "{not json");
    expect(outbox.pending()).toBe(0);
    await outbox.add(alert("a1"));
    expect(outbox.pending()).toBe(0);
  });
});

describe("retry rules", () => {
  test("backs off 2 s, 4 s, 8 s… up to 30 s", () => {
    expect([1, 2, 3, 4, 5, 10].map(retryDelay)).toEqual([2000, 4000, 8000, 16000, 30000, 30000]);
  });

  test("retries no signal, server trouble and rate limits; not bad requests", () => {
    expect(isRetryable(new NetworkError("network"))).toBe(true);
    expect(isRetryable(new ApiError(503, ""))).toBe(true);
    expect(isRetryable(new ApiError(429, ""))).toBe(true);
    expect(isRetryable(new ApiError(404, ""))).toBe(false);
    expect(isRetryable(new ApiError(422, ""))).toBe(false);
    expect(isRetryable(new Error("?"))).toBe(false);
  });
});
