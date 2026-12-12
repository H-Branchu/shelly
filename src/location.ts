import {
  checkPermissions,
  clearWatch,
  getCurrentPosition,
  requestPermissions,
  watchPosition,
  type Position,
  type PositionOptions,
} from "@tauri-apps/plugin-geolocation";

export type LocationSnapshot = {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  heading: number | null;
  speed: number | null;
  timestamp: number;
  source: "native" | "web";
};

export type LocationOptions = {
  enableHighAccuracy?: boolean;
  timeout?: number;
  maximumAge?: number;
};

const DEFAULT_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 0,
};

function resolveOptions(options?: LocationOptions): PositionOptions {
  return {
    enableHighAccuracy: options?.enableHighAccuracy ?? DEFAULT_OPTIONS.enableHighAccuracy,
    timeout: options?.timeout ?? DEFAULT_OPTIONS.timeout,
    maximumAge: options?.maximumAge ?? DEFAULT_OPTIONS.maximumAge,
  };
}

// Browsers report unavailable altitude/heading/speed as null or NaN.
function finiteOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toSnapshot(position: Position | GeolocationPosition, source: "native" | "web"): LocationSnapshot {
  const { coords, timestamp } = position;
  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracy: coords.accuracy,
    altitude: finiteOrNull(coords.altitude),
    heading: finiteOrNull(coords.heading),
    speed: finiteOrNull(coords.speed),
    timestamp,
    source,
  };
}

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function isPermissionDeniedError(err: unknown): boolean {
  return err instanceof Error && err.message.toLowerCase().includes("permission denied");
}

async function ensureNativePermission(): Promise<boolean> {
  if (!isTauriRuntime()) return false;

  let status = await checkPermissions();
  if (status.location === "prompt" || status.location === "prompt-with-rationale") {
    status = await requestPermissions(["location"]);
  }

  if (status.location === "granted" || status.coarseLocation === "granted") {
    return true;
  }

  throw new Error("Location permission denied.");
}

async function tryNative(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    return await ensureNativePermission();
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      throw err;
    }
    // Plugin is mobile-only; desktop Tauri falls back to navigator.geolocation.
    return false;
  }
}

function webGetCurrentPosition(options: PositionOptions): Promise<LocationSnapshot> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("Geolocation is not supported in this environment."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(toSnapshot(pos, "web")),
      (err) => reject(new Error(err.message || "Failed to get current location.")),
      options,
    );
  });
}

/** Check native geolocation permission without prompting. Returns null outside Tauri mobile. */
export async function checkLocationPermission(): Promise<boolean | null> {
  if (!isTauriRuntime()) return null;
  try {
    const status = await checkPermissions();
    return status.location === "granted" || status.coarseLocation === "granted";
  } catch {
    return null;
  }
}

/** Request native geolocation permission. Returns true if granted. */
export async function requestLocationPermission(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    return await ensureNativePermission();
  } catch {
    return false;
  }
}

export async function getCurrentLocation(options?: LocationOptions): Promise<LocationSnapshot> {
  const resolved = resolveOptions(options);
  if (await tryNative()) {
    const position = await getCurrentPosition(resolved);
    return toSnapshot(position, "native");
  }
  return webGetCurrentPosition(resolved);
}

export async function watchLiveLocation(
  onUpdate: (location: LocationSnapshot) => void,
  onError: (error: Error) => void,
  options?: LocationOptions,
): Promise<() => Promise<void>> {
  const resolved = resolveOptions(options);

  if (await tryNative()) {
    const watchId = await watchPosition(resolved, (position, err) => {
      if (err) {
        onError(new Error(err));
        return;
      }
      if (position) {
        onUpdate(toSnapshot(position, "native"));
      }
    });

    return async () => {
      await clearWatch(watchId);
    };
  }

  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    throw new Error("Geolocation is not supported in this environment.");
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => onUpdate(toSnapshot(pos, "web")),
    (err) => onError(new Error(err.message || "Live location error.")),
    resolved,
  );

  return async () => {
    navigator.geolocation.clearWatch(watchId);
  };
}
