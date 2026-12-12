use serde::Deserialize;
use serde_json::Value;
use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

#[cfg(not(target_os = "android"))]
use serde_json::json;
#[cfg(target_os = "android")]
use tauri::Manager;

#[cfg(target_os = "android")]
struct AndroidPlugin<R: Runtime>(tauri::plugin::PluginHandle<R>);

#[derive(Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct Window {
    start_ms: u64,
    end_ms: u64,
}

#[tauri::command]
async fn check_access<R: Runtime>(app: tauri::AppHandle<R>) -> Result<Value, String> {
    #[cfg(target_os = "android")]
    {
        let handle = app.state::<AndroidPlugin<R>>().0.clone();
        return handle
            .run_mobile_plugin_async("checkAccess", ())
            .await
            .map_err(|e| e.to_string());
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = app;
        Ok(json!({ "status": "unsupported" }))
    }
}

#[tauri::command]
async fn open_access_settings<R: Runtime>(app: tauri::AppHandle<R>) -> Result<Value, String> {
    #[cfg(target_os = "android")]
    {
        let handle = app.state::<AndroidPlugin<R>>().0.clone();
        return handle
            .run_mobile_plugin_async("openAccessSettings", ())
            .await
            .map_err(|e| e.to_string());
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = app;
        Ok(json!({ "status": "unsupported" }))
    }
}

#[tauri::command]
async fn query_activity<R: Runtime>(
    app: tauri::AppHandle<R>,
    window: Window,
) -> Result<Value, String> {
    const MAX_WINDOW_MS: u64 = 7 * 24 * 60 * 60 * 1000;
    let now_ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|_| "System clock is before the Unix epoch")?
        .as_millis() as u64;
    if window.end_ms <= window.start_ms
        || window.end_ms > now_ms
        || window.end_ms - window.start_ms > MAX_WINDOW_MS
    {
        return Err("Window must be in the past, non-empty, and at most seven days".into());
    }
    #[cfg(target_os = "android")]
    {
        let handle = app.state::<AndroidPlugin<R>>().0.clone();
        return handle
            .run_mobile_plugin_async("queryActivity", window)
            .await
            .map_err(|e| e.to_string());
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, window);
        Ok(json!({ "status": "unsupported" }))
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("phone-activity")
        .invoke_handler(tauri::generate_handler![
            check_access,
            open_access_settings,
            query_activity
        ])
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _app.manage(AndroidPlugin(_api.register_android_plugin(
                "com.shelly.phoneactivity",
                "PhoneActivityPlugin",
            )?));
            Ok(())
        })
        .build()
}
