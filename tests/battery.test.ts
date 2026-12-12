import { afterEach, describe, expect, test } from "bun:test";
import {
  batterySupported,
  batteryTone,
  getBatterySnapshot,
  toLevel,
  watchBattery,
} from "../src/battery";

class FakeBattery extends EventTarget {
  level = 0.5;
  charging = false;
}

function installNavigator(battery: FakeBattery | null | Error) {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    writable: true,
    value:
      battery === null
        ? {}
        : {
            getBattery: async () => {
              if (battery instanceof Error) throw battery;
              return battery;
            },
          },
  });
}

afterEach(() => {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    writable: true,
    value: {},
  });
});

describe("battery helpers", () => {
  test("rounds and clamps levels to 0-100", () => {
    expect(toLevel(0.504)).toBe(50);
    expect(toLevel(1.4)).toBe(100);
    expect(toLevel(-0.2)).toBe(0);
    expect(toLevel(Number.NaN)).toBe(0);
  });

  test("batteryTone boundaries", () => {
    expect(batteryTone(100)).toBe("high");
    expect(batteryTone(50)).toBe("high");
    expect(batteryTone(49)).toBe("medium");
    expect(batteryTone(20)).toBe("medium");
    expect(batteryTone(19)).toBe("low");
    expect(batteryTone(0)).toBe("low");
  });

  test("reads a snapshot from navigator.getBattery", async () => {
    const battery = new FakeBattery();
    battery.level = 0.78;
    battery.charging = true;
    installNavigator(battery);
    expect(batterySupported()).toBe(true);
    expect(await getBatterySnapshot()).toEqual({ level: 78, charging: true });
  });

  test("unsupported browsers report it instead of throwing weirdly", async () => {
    installNavigator(null);
    expect(batterySupported()).toBe(false);
    await expect(getBatterySnapshot()).rejects.toThrow("not supported");
  });

  test("watches level/charging changes and stops cleanly", async () => {
    const battery = new FakeBattery();
    battery.level = 0.4;
    installNavigator(battery);
    const updates: Array<{ level: number; charging: boolean }> = [];
    const stop = await watchBattery((snapshot) => updates.push(snapshot));
    expect(updates).toEqual([{ level: 40, charging: false }]);

    battery.level = 0.2;
    battery.charging = true;
    battery.dispatchEvent(new Event("levelchange"));
    battery.dispatchEvent(new Event("chargingchange"));
    expect(updates).toEqual([
      { level: 40, charging: false },
      { level: 20, charging: true },
      { level: 20, charging: true },
    ]);

    stop();
    battery.level = 0.1;
    battery.dispatchEvent(new Event("levelchange"));
    expect(updates).toHaveLength(3);
    // Calling stop twice is harmless (StrictMode / unmount races).
    stop();
  });

  test("watchBattery reports getBattery errors and returns a no-op stop", async () => {
    installNavigator(new Error("battery access denied"));
    const errors: string[] = [];
    const stop = await watchBattery(() => {}, (e) => errors.push(e.message));
    expect(errors).toEqual(["battery access denied"]);
    expect(() => stop()).not.toThrow();
  });
});
