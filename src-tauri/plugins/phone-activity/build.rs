const COMMANDS: &[&str] = &["check_access", "open_access_settings", "query_activity"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
