const COMMANDS: &[&str] = &[
    "get_steps",
    "start_tracking",
    "stop_tracking",
    "request_permission",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .ios_path("ios")
        .build();
}
