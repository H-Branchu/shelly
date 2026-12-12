#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_steps::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_phone_activity::init())
        .plugin(tauri_plugin_instagram_share::init());

    // The geolocation plugin only supports Android and iOS, so it is compiled
    // and registered on those targets only.
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_geolocation::init());

    builder
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
