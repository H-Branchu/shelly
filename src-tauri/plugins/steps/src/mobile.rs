use tauri::{
    AppHandle, Runtime,
    plugin::{PluginApi, PluginHandle},
};

use crate::error::Result;
use crate::models::{PermissionResponse, StepsReading};

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_steps);

/// Bridge to the native Health Connect (Android) / HealthKit (iOS) plugin.
pub struct Native<R: Runtime>(PluginHandle<R>);

pub fn init<R: Runtime, C: serde::de::DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> Result<Native<R>> {
    #[cfg(target_os = "android")]
    let handle = api.register_android_plugin("com.shelly.steps", "StepsPlugin")?;
    #[cfg(target_os = "ios")]
    let handle = api.register_ios_plugin(init_plugin_steps)?;
    Ok(Native(handle))
}

impl<R: Runtime> Native<R> {
    pub async fn read_today(&self) -> Result<StepsReading> {
        let handle = self.0.clone();
        // `run_mobile_plugin` blocks until the native side answers.
        tauri::async_runtime::spawn_blocking(move || {
            handle
                .run_mobile_plugin::<StepsReading>("getSteps", ())
                .map_err(Into::into)
        })
        .await
        .map_err(|e| crate::error::Error::Other(e.to_string()))?
    }

    pub async fn request_permission(&self) -> Result<bool> {
        let handle = self.0.clone();
        tauri::async_runtime::spawn_blocking(move || {
            handle
                .run_mobile_plugin::<PermissionResponse>("requestPermission", ())
                .map(|r| r.granted)
                .map_err(Into::into)
        })
        .await
        .map_err(|e| crate::error::Error::Other(e.to_string()))?
    }
}
