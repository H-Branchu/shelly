# tauri-plugin-steps

Exposes the user's step count (Android Health Connect / iOS HealthKit) and refreshes it every 5 minutes.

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

App setup: Android needs the `READ_STEPS` permission (declared in this plugin's manifest) and a Health Connect privacy-policy activity; iOS needs the HealthKit capability and `NSHealthShareUsageDescription` in Info.plist.
