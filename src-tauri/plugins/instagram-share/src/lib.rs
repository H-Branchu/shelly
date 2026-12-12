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

/// A 1080x1920 PNG is well under this once base64-encoded; reject anything silly.
const MAX_IMAGE_BASE64_LEN: usize = 12 * 1024 * 1024;

#[derive(Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct StoryRequest {
    image_base64: String,
    caption: String,
}

/// Opens Instagram's "add to story" screen with the image as the background.
/// Returns `{status: "opened" | "no_instagram" | "unsupported"}`.
#[tauri::command]
async fn share_story<R: Runtime>(
    app: tauri::AppHandle<R>,
    image_base64: String,
    caption: String,
) -> Result<Value, String> {
    if image_base64.is_empty() || image_base64.len() > MAX_IMAGE_BASE64_LEN {
        return Err("Image is empty or too large".into());
    }
    #[cfg(target_os = "android")]
    {
        let handle = app.state::<AndroidPlugin<R>>().0.clone();
        return handle
            .run_mobile_plugin_async("shareStory", StoryRequest { image_base64, caption })
            .await
            .map_err(|e| e.to_string());
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, caption);
        Ok(json!({ "status": "unsupported" }))
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("instagram-share")
        .invoke_handler(tauri::generate_handler![share_story])
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _app.manage(AndroidPlugin(_api.register_android_plugin(
                "com.shelly.instagramshare",
                "InstagramSharePlugin",
            )?));
            Ok(())
        })
        .build()
}
