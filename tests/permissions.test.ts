import { beforeEach, describe, expect, mock, test } from "bun:test";

// Mock Tauri / native modules before importing permissions.ts
const mockCheckLocation = mock(async () => true as boolean | null);
const mockRequestLocation = mock(async () => true);
const mockCheckNotif = mock(async () => true);
const mockEnsureNotif = mock(async () => true);
const mockStepsPerm = mock(async () => true);
const mockStepsStart = mock(async () => undefined);
const mockPhoneCheck = mock(async () => ({ status: "granted" as const }));
const mockPhoneOpen = mock(async () => ({ status: "opened" as const }));
const mockStatsConsent = mock(async () => ({ shared: false }));
const mockSetStatsConsent = mock(async (shared: boolean) => ({ shared }));

mock.module("@tauri-apps/api/core", () => ({
  isTauri: () => false,
  invoke: mock(async () => ({})),
}));

mock.module("tauri-plugin-steps-api", () => ({
  requestPermission: mockStepsPerm,
  startTracking: mockStepsStart,
}));

mock.module("../src/location", () => ({
  checkLocationPermission: mockCheckLocation,
  requestLocationPermission: mockRequestLocation,
}));

mock.module("../src/notifications", () => ({
  checkNotificationPermission: mockCheckNotif,
  ensureNotificationPermission: mockEnsureNotif,
}));

mock.module("../src/phoneActivity", () => ({
  checkPhoneActivityAccess: mockPhoneCheck,
  openPhoneActivityAccessSettings: mockPhoneOpen,
}));

mock.module("../src/api", () => ({
  STORAGE_PREFIX: "shelly.",
  api: {
    statsConsent: mockStatsConsent,
    setStatsConsent: mockSetStatsConsent,
  },
}));

const {
  canCompleteChecklist,
  grantPermission,
  initialPermissions,
  isChecklistDone,
  loadPermissionStates,
  markChecklistDone,
  PERMISSIONS_DONE_KEY,
  probePermissions,
  savePermissionStates,
} = await import("../src/permissions/permissions");

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
  },
  configurable: true,
});

beforeEach(() => {
  store.clear();
  mockCheckLocation.mockReset();
  mockRequestLocation.mockReset();
  mockCheckNotif.mockReset();
  mockEnsureNotif.mockReset();
  mockStepsPerm.mockReset();
  mockStepsStart.mockReset();
  mockPhoneCheck.mockReset();
  mockPhoneOpen.mockReset();
  mockStatsConsent.mockReset();
  mockSetStatsConsent.mockReset();

  mockStatsConsent.mockResolvedValue({ shared: false });
  mockSetStatsConsent.mockImplementation(async (shared: boolean) => ({ shared }));
  mockCheckLocation.mockResolvedValue(true);
  mockRequestLocation.mockResolvedValue(true);
  mockCheckNotif.mockResolvedValue(true);
  mockEnsureNotif.mockResolvedValue(true);
  mockPhoneCheck.mockResolvedValue({ status: "granted" });
  mockStepsPerm.mockResolvedValue(true);
});

describe("permissions checklist", () => {
  test("canCompleteChecklist requires all 5 permissions to be granted", () => {
    const states = initialPermissions();
    expect(canCompleteChecklist(states)).toBe(false);

    states.location = "granted";
    states.notifications = "granted";
    states.steps = "granted";
    states.phoneActivity = "granted";
    expect(canCompleteChecklist(states)).toBe(false);

    states.statsTable = "granted";
    expect(canCompleteChecklist(states)).toBe(true);
  });

  test("completion flag is stored under shelly. prefix", () => {
    expect(PERMISSIONS_DONE_KEY).toBe("shelly.permissionsDone");
    expect(isChecklistDone()).toBe(false);
    markChecklistDone(true);
    expect(isChecklistDone()).toBe(true);
    markChecklistDone(false);
    expect(isChecklistDone()).toBe(false);
  });

  test("checklist answers survive a reload", () => {
    const states = initialPermissions();
    states.location = "granted";
    states.phoneActivity = "denied";
    savePermissionStates(states);

    const reloaded = loadPermissionStates();
    expect(reloaded.location).toBe("granted");
    expect(reloaded.phoneActivity).toBe("denied");
    expect(reloaded.statsTable).toBe("pending");
  });

  test("a corrupt saved checklist falls back to a fresh one", () => {
    store.set("shelly.permissionsState", "{not json");
    expect(loadPermissionStates()).toEqual(initialPermissions());
  });

  test("on web, sensor permissions grant without calling native APIs, while statsTable calls backend", async () => {
    expect(await grantPermission("location", false)).toBe("granted");
    expect(await grantPermission("notifications", false)).toBe("granted");
    expect(await grantPermission("steps", false)).toBe("granted");
    expect(await grantPermission("phoneActivity", false)).toBe("granted");
    expect(mockRequestLocation).not.toHaveBeenCalled();
    expect(mockEnsureNotif).not.toHaveBeenCalled();
    expect(mockStepsPerm).not.toHaveBeenCalled();

    expect(await grantPermission("statsTable", false)).toBe("granted");
    expect(mockSetStatsConsent).toHaveBeenCalledWith(true);
  });

  test("on Android, grantPermission invokes real native APIs and reports denied if rejected", async () => {
    mockRequestLocation.mockResolvedValueOnce(false);
    expect(await grantPermission("location", true)).toBe("denied");
    expect(mockRequestLocation).toHaveBeenCalledTimes(1);

    expect(await grantPermission("notifications", true)).toBe("granted");
    expect(mockEnsureNotif).toHaveBeenCalledTimes(1);

    expect(await grantPermission("steps", true)).toBe("granted");
    expect(mockStepsPerm).toHaveBeenCalledTimes(1);
    expect(mockStepsStart).toHaveBeenCalledTimes(1);
  });

  test("on Android, a refused Health permission is reported as denied and never starts tracking", async () => {
    mockStepsPerm.mockResolvedValueOnce(false);
    expect(await grantPermission("steps", true)).toBe("denied");
    expect(mockStepsStart).not.toHaveBeenCalled();
  });

  test("probePermissions checks backend consent on web and native APIs on Android", async () => {
    mockStatsConsent.mockResolvedValueOnce({ shared: true });
    const webStates = await probePermissions(false);
    expect(webStates.statsTable).toBe("granted");
    expect(webStates.location).toBe("pending");
    expect(mockCheckLocation).not.toHaveBeenCalled();

    mockStatsConsent.mockResolvedValueOnce({ shared: true });
    const androidStates = await probePermissions(true);
    expect(androidStates.statsTable).toBe("granted");
    expect(androidStates.location).toBe("granted");
    expect(androidStates.notifications).toBe("granted");
    expect(androidStates.phoneActivity).toBe("granted");
  });

  test("an unreachable consent endpoint reports unknown, never a downgrade", async () => {
    mockStatsConsent.mockRejectedValueOnce(new Error("network"));
    const offline = await probePermissions(false);
    expect(offline.statsTable).toBeNull();
  });
});
