use serde::{Deserialize, Serialize};

/// Event emitted every refresh with a [`StepsReading`].
pub const EVENT_UPDATED: &str = "steps://updated";
/// Event emitted when a refresh fails, payload is the error message.
pub const EVENT_ERROR: &str = "steps://error";

/// Today's step total, as reported by the platform health API.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct StepsReading {
    /// Total steps in the window.
    pub steps: u64,
    /// Window start (RFC 3339), local midnight.
    pub start: String,
    /// Window end (RFC 3339), time of the read.
    pub end: String,
    /// Data source, e.g. "health-connect" or "healthkit".
    pub source: String,
}

#[cfg(mobile)]
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PermissionResponse {
    pub granted: bool,
}
