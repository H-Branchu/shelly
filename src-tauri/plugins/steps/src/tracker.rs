use std::future::Future;
use std::time::Duration;

use crate::error::Result;
use crate::models::StepsReading;

/// Steps are refreshed once every 5 minutes.
pub const REFRESH_INTERVAL: Duration = Duration::from_secs(5 * 60);

/// Reads immediately, then once per `period`, handing each result to `sink`.
/// Runs until the task is aborted.
pub async fn run<F, Fut, S>(period: Duration, mut read: F, mut sink: S)
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Result<StepsReading>>,
    S: FnMut(Result<StepsReading>),
{
    let mut ticker = tokio::time::interval(period);
    ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
    loop {
        ticker.tick().await; // first tick completes immediately
        sink(read().await);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{
        Arc,
        atomic::{AtomicU64, Ordering},
    };

    #[tokio::test(start_paused = true)]
    async fn reads_immediately_then_every_five_minutes() {
        let calls = Arc::new(AtomicU64::new(0));
        let c = calls.clone();
        let handle = tokio::spawn(run(
            REFRESH_INTERVAL,
            move || {
                let n = c.fetch_add(1, Ordering::SeqCst) + 1;
                async move {
                    Ok(StepsReading {
                        steps: n,
                        start: String::new(),
                        end: String::new(),
                        source: "test".into(),
                    })
                }
            },
            |_| {},
        ));

        tokio::time::sleep(Duration::from_secs(1)).await;
        assert_eq!(calls.load(Ordering::SeqCst), 1, "immediate read");

        tokio::time::sleep(Duration::from_secs(299)).await;
        assert_eq!(calls.load(Ordering::SeqCst), 1, "nothing before 5 min");

        tokio::time::sleep(Duration::from_secs(2)).await;
        assert_eq!(calls.load(Ordering::SeqCst), 2, "second read at 5 min");

        handle.abort();
        tokio::time::sleep(Duration::from_secs(900)).await;
        assert_eq!(calls.load(Ordering::SeqCst), 2, "stopped after abort");
    }
}
