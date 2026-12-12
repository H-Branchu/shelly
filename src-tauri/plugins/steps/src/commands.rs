use tauri::{AppHandle, Runtime, State, command};

use crate::Steps;
use crate::error::Result;
use crate::models::StepsReading;

/// Today's step count. Served from cache when it is less than 5 minutes old.
#[command]
pub(crate) async fn get_steps<R: Runtime>(
    _app: AppHandle<R>,
    steps: State<'_, Steps<R>>,
) -> Result<StepsReading> {
    steps.get_steps().await
}

/// Starts the 5-minute refresh loop (reads immediately). Idempotent.
#[command]
pub(crate) fn start_tracking<R: Runtime>(
    app: AppHandle<R>,
    steps: State<'_, Steps<R>>,
) -> Result<()> {
    steps.start_tracking(app);
    Ok(())
}

#[command]
pub(crate) fn stop_tracking<R: Runtime>(
    _app: AppHandle<R>,
    steps: State<'_, Steps<R>>,
) -> Result<()> {
    steps.stop_tracking();
    Ok(())
}

/// Asks the OS for permission to read steps. Returns whether it was granted.
#[command]
pub(crate) async fn request_permission<R: Runtime>(
    _app: AppHandle<R>,
    steps: State<'_, Steps<R>>,
) -> Result<bool> {
    steps.native.request_permission().await
}
