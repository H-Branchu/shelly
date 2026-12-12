package com.shelly.phoneactivity;

import android.app.Activity;
import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Process;
import android.os.SystemClock;
import android.os.UserManager;
import android.provider.Settings;

import org.json.JSONArray;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import app.tauri.annotation.Command;
import app.tauri.annotation.TauriPlugin;
import app.tauri.plugin.Invoke;
import app.tauri.plugin.JSObject;
import app.tauri.plugin.Plugin;

@TauriPlugin
public class PhoneActivityPlugin extends Plugin {
    private static final long DAY_MS = 24L * 60 * 60 * 1000;
    private final Activity activity;

    public PhoneActivityPlugin(Activity activity) {
        super(activity);
        this.activity = activity;
    }

    private JSObject status(String status) {
        JSObject result = new JSObject();
        result.put("status", status);
        return result;
    }

    // Usage access is special app access, not an Android runtime permission.
    private String accessStatus() {
        if (Build.VERSION.SDK_INT < 28) return "unsupported";
        try {
            AppOpsManager ops = (AppOpsManager) activity.getSystemService(Context.APP_OPS_SERVICE);
            if (ops == null) return "unavailable";
            int mode = Build.VERSION.SDK_INT >= 29
                ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), activity.getPackageName())
                : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), activity.getPackageName());
            return mode == AppOpsManager.MODE_ALLOWED ? "granted" : "denied";
        } catch (RuntimeException e) {
            return "unavailable";
        }
    }

    @Command
    public void checkAccess(Invoke invoke) {
        invoke.resolve(status(accessStatus()));
    }

    @Command
    public void openAccessSettings(Invoke invoke) {
        if (Build.VERSION.SDK_INT < 28) {
            invoke.resolve(status("unsupported"));
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                activity.startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
                // Opening Settings is not a grant. Call checkAccess again after returning.
                invoke.resolve(status("opened"));
            } catch (RuntimeException e) {
                invoke.resolve(status("unavailable"));
            }
        });
    }

    @Command
    public void queryActivity(Invoke invoke) {
        long start = invoke.getArgs().optLong("startMs", -1);
        long end = invoke.getArgs().optLong("endMs", -1);
        long now = System.currentTimeMillis();
        if (start < 0 || end <= start || end > now || end - start > 7 * DAY_MS) {
            invoke.reject("Window must be in the past, non-empty, and at most seven days");
            return;
        }
        String access = accessStatus();
        if (!access.equals("granted")) {
            invoke.resolve(status(access.equals("denied") ? "permission_denied" : access));
            return;
        }
        // Querying usage history can be slow; do not block Android's main thread.
        new Thread(() -> {
            try {
                UserManager users = (UserManager) activity.getSystemService(Context.USER_SERVICE);
                UsageStatsManager usage = (UsageStatsManager) activity.getSystemService(Context.USAGE_STATS_SERVICE);
                if (users == null || !users.isUserUnlocked() || usage == null) {
                    invoke.resolve(status("history_unavailable"));
                    return;
                }
                long queryStart = Math.max(0, start - DAY_MS);
                // Android 9 lacks startup/shutdown usage events. Do not infer
                // intervals from before the current boot across an unseen reboot.
                if (Build.VERSION.SDK_INT == 28) {
                    queryStart = Math.max(queryStart, Math.max(0, System.currentTimeMillis() - SystemClock.elapsedRealtime()));
                }
                long queryEnd = Math.min(System.currentTimeMillis(), end + DAY_MS);
                if (queryStart >= queryEnd) {
                    invoke.resolve(status("history_unavailable"));
                    return;
                }
                UsageEvents events = usage.queryEvents(queryStart, queryEnd);
                if (events == null) {
                    invoke.resolve(status("history_unavailable"));
                    return;
                }
                List<Intervals.Event> transitions = new ArrayList<>();
                UsageEvents.Event event = new UsageEvents.Event();
                while (events.hasNextEvent()) {
                    if (!events.getNextEvent(event)) break;
                    Intervals.Kind kind = null;
                    switch (event.getEventType()) {
                        case UsageEvents.Event.SCREEN_INTERACTIVE: kind = Intervals.Kind.INTERACTIVE; break;
                        case UsageEvents.Event.SCREEN_NON_INTERACTIVE: kind = Intervals.Kind.NON_INTERACTIVE; break;
                        case UsageEvents.Event.DEVICE_SHUTDOWN:
                        case UsageEvents.Event.DEVICE_STARTUP: kind = Intervals.Kind.RESET; break;
                        default: break;
                    }
                    // Deliberately never read package names, class names or other app details.
                    if (kind != null) transitions.add(new Intervals.Event(event.getTimeStamp(), kind));
                }
                transitions.sort(Comparator.comparingLong(e -> e.time));
                List<Intervals.Interval> intervals = Intervals.reconstruct(start, end, transitions);
                long interactive = 0, nonInteractive = 0, unknown = 0;
                JSONArray resultIntervals = new JSONArray();
                for (Intervals.Interval interval : intervals) {
                    long duration = interval.endMs - interval.startMs;
                    if (interval.state.equals("interactive")) interactive += duration;
                    else if (interval.state.equals("non_interactive")) nonInteractive += duration;
                    else unknown += duration;
                    JSObject row = new JSObject();
                    row.put("startMs", interval.startMs);
                    row.put("endMs", interval.endMs);
                    row.put("state", interval.state);
                    resultIntervals.put(row);
                }
                // Access may have been revoked while the query was running.
                String currentAccess = accessStatus();
                if (!currentAccess.equals("granted")) {
                    invoke.resolve(status(currentAccess.equals("denied") ? "permission_denied" : currentAccess));
                    return;
                }
                if (interactive + nonInteractive == 0) {
                    invoke.resolve(status("history_unavailable"));
                    return;
                }
                JSObject result = status(unknown > 0 ? "partial" : "available");
                result.put("intervals", resultIntervals);
                result.put("interactiveMs", interactive);
                result.put("nonInteractiveMs", nonInteractive);
                result.put("unknownMs", unknown);
                invoke.resolve(result);
            } catch (SecurityException e) {
                invoke.resolve(status(accessStatus().equals("denied") ? "permission_denied" : "history_unavailable"));
            } catch (RuntimeException e) {
                invoke.resolve(status("history_unavailable"));
            }
        }, "shelly-screen-activity").start();
    }
}
