import { afterAll, describe, expect, mock, test } from "bun:test";
import type { PermissionStatus } from "@tauri-apps/plugin-geolocation";

type NativeHandlers = {
  check: () => Promise<PermissionStatus>;
  request: (permissions: string[] | null) => Promise<PermissionStatus>;
  get: (options?: unknown) => Promise<unknown>;
  watch: (
    options: unknown,
    callback: (position: unknown, error?: string) => void,
  ) => Promise<number>;
  clear: (id: number) => Promise<void>;
};

const handlers: NativeHandlers = {
  check: async () => ({ location: "granted", coarseLocation: "granted" }),
  request: async () => ({ location: "granted", coarseLocation: "granted" }),
  get: async () => ({
    coords: { latitude: 10, longitude: 20, accuracy: 5, altitude: 1, heading: 2, speed: 3 },
    timestamp: 1000,
  }),
  watch: async () => 42,
  clear: async () => {},
};

mock.module("@tauri-apps/plugin-geolocation", () => ({
  checkPermissions: () => handlers.check(),
  requestPermissions: (permissions: string[] | null) => handlers.request(permissions),
  getCurrentPosition: (options?: unknown) => handlers.get(options),
  watchPosition: (
    options: unknown,
    callback: (position: unknown, error?: string) => void,
  ) => handlers.watch(options, callback),
  clearWatch: (id: number) => handlers.clear(id),
}));

const { getCurrentLocation, watchLiveLocation } = await import("../src/location");

const web = {
  getCount: 0,
  watchCount: 0,
  cleared: [] as number[],
  watchCallback: undefined as ((position: unknown) => void) | undefined,
  watchError: undefined as ((error: { message: string }) => void) | undefined,
};

function installWeb(options: { getError?: string } = {}) {
  web.getCount = 0;
  web.watchCount = 0;
  web.cleared = [];
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    writable: true,
    value: {
      geolocation: {
        getCurrentPosition: (
          success: (position: unknown) => void,
          failure: (error: { message: string }) => void,
        ) => {
          web.getCount += 1;
          if (options.getError) {
            failure({ message: options.getError });
          } else {
            success({
              coords: {
                latitude: 1.5,
                longitude: 2.5,
                accuracy: 3,
                altitude: null,
                heading: NaN,
                speed: NaN,
              },
              timestamp: 77,
            });
          }
        },
        watchPosition: (
          success: (position: unknown) => void,
          failure: (error: { message: string }) => void,
        ) => {
          web.watchCount += 1;
          web.watchCallback = success;
          web.watchError = failure;
          return 9;
        },
        clearWatch: (id: number) => {
          web.cleared.push(id);
        },
      },
    },
  });
}

function installTauriRuntime() {
  (globalThis as { window?: unknown }).window = { __TAURI_INTERNALS__: {} };
}

function resetHandlers() {
  handlers.check = async () => ({ location: "granted", coarseLocation: "granted" });
  handlers.request = async () => ({ location: "granted", coarseLocation: "granted" });
  handlers.get = async () => ({
    coords: { latitude: 10, longitude: 20, accuracy: 5, altitude: 1, heading: 2, speed: 3 },
    timestamp: 1000,
  });
  handlers.watch = async () => 42;
  handlers.clear = async () => {};
}

describe("web fallback", () => {
  test("getCurrentLocation maps a browser position and normalizes NaN fields", async () => {
    installWeb();
    const snapshot = await getCurrentLocation({ timeout: 5 });
    expect(snapshot.source).toBe("web");
    expect(snapshot.latitude).toBe(1.5);
    expect(snapshot.altitude).toBeNull();
    expect(snapshot.heading).toBeNull();
    expect(snapshot.speed).toBeNull();
    expect(web.getCount).toBe(1);
  });

  test("watchLiveLocation reports updates and stop clears the watch", async () => {
    installWeb();
    const updates: Array<{ latitude: number; source: string }> = [];
    const stop = await watchLiveLocation((location) => updates.push(location), () => {});
    expect(web.watchCount).toBe(1);
    web.watchCallback!({
      coords: { latitude: 1, longitude: 2, accuracy: 3, altitude: null, heading: null, speed: null },
      timestamp: 4,
    });
    expect(updates).toEqual([{ latitude: 1, longitude: 2, accuracy: 3, altitude: null, heading: null, speed: null, timestamp: 4, source: "web" }]);
    await stop();
    expect(web.cleared).toEqual([9]);
  });

  test("browser errors are surfaced as Error instances", async () => {
    installWeb({ getError: "User denied Geolocation" });
    const error = await getCurrentLocation().catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe("User denied Geolocation");
  });

  test("unsupported environments reject instead of hanging", async () => {
    Object.defineProperty(globalThis, "navigator", { configurable: true, writable: true, value: {} });
    const error = await getCurrentLocation().catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toContain("not supported");
  });
});

describe("native path", () => {
  test("falls back to the browser when the plugin is not registered", async () => {
    resetHandlers();
    installWeb();
    installTauriRuntime();
    handlers.check = async () => {
      throw new Error("plugin:geolocation|check_permissions not found");
    };
    const snapshot = await getCurrentLocation();
    expect(snapshot.source).toBe("web");
    delete (globalThis as { window?: unknown }).window;
  });

  test("requests permission when the status is prompt", async () => {
    resetHandlers();
    installWeb();
    installTauriRuntime();
    let requested: string[] | null = null;
    handlers.check = async () => ({ location: "prompt", coarseLocation: "prompt" });
    handlers.request = async (permissions) => {
      requested = permissions;
      return { location: "granted", coarseLocation: "granted" };
    };
    const snapshot = await getCurrentLocation();
    expect(requested).toEqual(["location"]);
    expect(snapshot.source).toBe("native");
    delete (globalThis as { window?: unknown }).window;
  });

  test("a denied permission is surfaced and does not fall back to the browser", async () => {
    resetHandlers();
    installWeb();
    installTauriRuntime();
    handlers.check = async () => ({ location: "prompt", coarseLocation: "prompt" });
    handlers.request = async () => ({ location: "denied", coarseLocation: "denied" });
    const error = await getCurrentLocation().catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toContain("permission denied");
    expect(web.getCount).toBe(0);
    delete (globalThis as { window?: unknown }).window;
  });

  test("watchPosition errors reach onError and stop clears the native watcher", async () => {
    resetHandlers();
    installWeb();
    installTauriRuntime();
    let callback: ((position: unknown, error?: string) => void) | undefined;
    const cleared: number[] = [];
    handlers.watch = async (_options, next) => {
      callback = next;
      return 42;
    };
    handlers.clear = async (id) => {
      cleared.push(id);
    };
    const updates: unknown[] = [];
    const errors: Error[] = [];
    const stop = await watchLiveLocation(
      (location) => updates.push(location),
      (error) => errors.push(error),
    );
    callback!({
      coords: { latitude: 5, longitude: 6, accuracy: 7, altitude: null, heading: null, speed: null },
      timestamp: 1,
    });
    callback!(null, "boom");
    expect(updates).toHaveLength(1);
    expect(errors.map((error) => error.message)).toEqual(["boom"]);
    await stop();
    expect(cleared).toEqual([42]);
    delete (globalThis as { window?: unknown }).window;
  });
});

afterAll(() => {
  delete (globalThis as { window?: unknown }).window;
});
