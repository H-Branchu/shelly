use std::marker::PhantomData;

use tauri::{AppHandle, Runtime, plugin::PluginApi};

use crate::error::{Error, Result};
use crate::models::StepsReading;

/// Desktop has no pedometer: every call reports the platform as unsupported.
pub struct Native<R: Runtime>(PhantomData<fn() -> R>);

pub fn init<R: Runtime, C: serde::de::DeserializeOwned>(
    _app: &AppHandle<R>,
    _api: PluginApi<R, C>,
) -> Result<Native<R>> {
    Ok(Native(PhantomData))
}

impl<R: Runtime> Native<R> {
    pub async fn read_today(&self) -> Result<StepsReading> {
        Err(Error::Unsupported)
    }

    pub async fn request_permission(&self) -> Result<bool> {
        Err(Error::Unsupported)
    }
}
