const COMMANDS: &[&str] = &[
    "get_steps",
    "start_tracking",
    "stop_tracking",
    "request_permission",
];

fn main() {
    // HealthKit requires the `com.apple.developer.healthkit` entitlement. Tauri
    // patches the generated Xcode project during `tauri ios build`; this is a
    // no-op outside macOS or when no iOS project is present.
    #[cfg(target_os = "macos")]
    tauri_plugin::mobile::update_entitlements(|entitlements| {
        entitlements.insert("com.apple.developer.healthkit".into(), true.into());
    })
    .expect("failed to add the HealthKit entitlement to the iOS project");

    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .ios_path("ios")
        .build();
}
