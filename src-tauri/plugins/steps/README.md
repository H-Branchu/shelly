# tauri-plugin-steps

Exposes the user's step count (Android Health Connect / iOS HealthKit) and refreshes it every 5 minutes while the app process is running (mobile OSes may suspend background timers).

```rust
tauri::Builder::default().plugin(tauri_plugin_steps::init())
```

Add `"steps:default"` to your capability. In JS (`guest-js/index.ts`):

```ts
await requestPermission();
await startTracking();                       // reads now, then every 5 min
const off = await onStepsUpdated(r => console.log(r.steps));
```

Commands: `get_steps`, `start_tracking`, `stop_tracking`, `request_permission`.
Events: `steps://updated`, `steps://error`. Desktop returns an "unsupported platform" error.

App setup:
- **Android**: requires `minSdk` 26 (Health Connect); the `READ_STEPS` permission and an `<activity-alias>` for the host app's `MainActivity` are declared in this plugin's manifest. The alias handles `android.intent.action.VIEW_PERMISSION_USAGE` (Android 14+) and `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE` (Android 13 and older); without it Health Connect rejects every permission request with "Incorrect health permission state". Steps only show up if a source such as Samsung Health syncs them into Health Connect.
- **iOS**: `src-tauri/Info.ios.plist` supplies `NSHealthShareUsageDescription`; the plugin build script injects the `com.apple.developer.healthkit` entitlement into the generated Xcode project on macOS. If signing complains, enable HealthKit for the App ID in the Apple Developer portal. The iOS simulator starts with an empty Health store. HealthKit does not disclose read-permission grants, so a denied read looks like zero steps.
- **Web/desktop**: `requestPermission`/`getSteps` only work inside a Tauri webview; desktop returns "unsupported platform", and a plain browser must not call the JS API.
