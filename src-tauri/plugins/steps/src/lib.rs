//! Tauri plugin that exposes the user's step count and refreshes it every 5 minutes.
//!
//! Commands: `get_steps`, `start_tracking`, `stop_tracking`, `request_permission`.
//! Events: `steps://updated` (payload [`StepsReading`]) and `steps://error` (string).

use std::sync::{Arc, Mutex};
use std::time::Instant;

use tauri::{
    AppHandle, Emitter, Manager, Runtime,
    plugin::{Builder, TauriPlugin},
};

mod commands;
#[cfg(desktop)]
mod desktop;
mod error;
#[cfg(mobile)]
mod mobile;
mod models;
mod tracker;

#[cfg(desktop)]
use desktop as platform;
#[cfg(mobile)]
use mobile as platform;

pub use error::{Error, Result};
pub use models::{EVENT_ERROR, EVENT_UPDATED, StepsReading};
pub use tracker::REFRESH_INTERVAL;

/// Plugin state, available via `app.steps()` / `app.state::<Steps<R>>()`.
pub struct Steps<R: Runtime> {
    native: Arc<platform::Native<R>>,
    cache: Arc<Mutex<Option<(Instant, StepsReading)>>>,
    task: Mutex<Option<tauri::async_runtime::JoinHandle<()>>>,
}

impl<R: Runtime> Steps<R> {
    /// Cached reading if younger than [`REFRESH_INTERVAL`], otherwise a fresh read.
    pub async fn get_steps(&self) -> Result<StepsReading> {
        if let Some((at, reading)) = self.cache.lock().unwrap().as_ref() {
            if at.elapsed() < REFRESH_INTERVAL {
                return Ok(reading.clone());
            }
        }
        let reading = self.native.read_today().await?;
        *self.cache.lock().unwrap() = Some((Instant::now(), reading.clone()));
        Ok(reading)
    }

    /// Starts the refresh loop; no-op if already running.
    pub fn start_tracking(&self, app: AppHandle<R>) {
        let mut task = self.task.lock().unwrap();
        if task.as_ref().is_some_and(|t| !t.inner().is_finished()) {
            return;
        }
        let native = self.native.clone();
        let cache = self.cache.clone();
        *task = Some(tauri::async_runtime::spawn(tracker::run(
            REFRESH_INTERVAL,
            move || {
                let native = native.clone();
                async move { native.read_today().await }
            },
            move |result| match result {
                Ok(reading) => {
                    *cache.lock().unwrap() = Some((Instant::now(), reading.clone()));
                    let _ = app.emit(EVENT_UPDATED, reading);
                }
                Err(e) => {
                    let _ = app.emit(EVENT_ERROR, e.to_string());
                }
            },
        )));
    }

    pub fn stop_tracking(&self) {
        if let Some(task) = self.task.lock().unwrap().take() {
            task.abort();
        }
    }
}

/// Extension trait: `app.steps()`.
pub trait StepsExt<R: Runtime> {
    fn steps(&self) -> &Steps<R>;
}

impl<R: Runtime, T: Manager<R>> StepsExt<R> for T {
    fn steps(&self) -> &Steps<R> {
        self.state::<Steps<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("steps")
        .invoke_handler(tauri::generate_handler![
            commands::get_steps,
            commands::start_tracking,
            commands::stop_tracking,
            commands::request_permission,
        ])
        .setup(|app, api| {
            let native = platform::init(app, api)?;
            app.manage(Steps {
                native: Arc::new(native),
                cache: Arc::new(Mutex::new(None)),
                task: Mutex::new(None),
            });
            Ok(())
        })
        .build()
}
