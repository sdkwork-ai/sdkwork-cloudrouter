use std::sync::Arc;
use std::time::{Duration, Instant};

use dashmap::DashMap;
use prometheus::{IntGauge, Opts};
use sdkwork_cloudrouter_config::RedisConfig;
use sdkwork_web_core::{RateLimitStore, WebFrameworkErrorKind};

const ONE_SECOND: Duration = Duration::from_secs(1);
const ONE_MINUTE: Duration = Duration::from_secs(60);
const ONE_DAY: Duration = Duration::from_secs(24 * 60 * 60);
const DEFAULT_ESTIMATED_INSTANCE_COUNT: u32 = 1;

/// Above this active-scope count, the limiter may sweep stale windows — but
/// at most once per [`LOCAL_RATE_LIMIT_SWEEP_INTERVAL`]. Sweeping on every
/// request once the threshold is crossed degenerates the hot path to
/// O(scopes) per check (exactly during Redis degradation, when this local
/// limiter is carrying the fleet). Below the threshold the per-key expiry
/// reset already keeps active windows fresh without a sweep.
const LOCAL_RATE_LIMIT_SWEEP_THRESHOLD: usize = 1024;
const LOCAL_RATE_LIMIT_SWEEP_INTERVAL: Duration = Duration::from_secs(60);

/// Environment override for the local-fallback instance-count divisor. The
/// k8s manifest pins it to the HPA maximum; deployments that assemble the
/// limiter through the no-argument constructors inherit the same resolution
/// instead of silently assuming a single instance.
const ESTIMATED_INSTANCE_COUNT_ENV: &str =
    "SDKWORK_CLOUDROUTER_PROVIDER_RATE_LIMIT_ESTIMATED_INSTANCE_COUNT";

fn estimated_instance_count_from_env() -> u32 {
    std::env::var(ESTIMATED_INSTANCE_COUNT_ENV)
        .ok()
        .and_then(|value| value.trim().parse::<u32>().ok())
        .filter(|value| *value > 0)
        .unwrap_or(DEFAULT_ESTIMATED_INSTANCE_COUNT)
}

#[derive(Debug, Clone)]
struct SlidingWindow {
    window_started_at: Instant,
    used: u32,
}

/// Local per-node rate-limit state backed by a sharded [`DashMap`].
///
/// Replacing the previous `Mutex<HashMap>` removes the single contention point
/// that serialized every rate-limit check across all scope keys. With DashMap,
/// independent scope keys (different API keys / tenants) are mutated in
/// parallel across shards, keeping the hot path scalable to tens of thousands
/// of QPS on a single gateway instance.
#[derive(Debug, Default)]
struct LocalGatewayInvocationRateLimiter {
    per_second: DashMap<String, SlidingWindow>,
    per_minute: DashMap<String, SlidingWindow>,
    per_day: DashMap<String, SlidingWindow>,
    /// Last full sweep instant, shared across the three maps so a request
    /// burst triggers at most one O(scopes) retain per sweep interval.
    last_sweep_at: std::sync::Mutex<Option<Instant>>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GatewayRateLimitSpec {
    pub requests_per_second: Option<i64>,
    /// Per-minute quota. A risk rule's `requests_per_minute` lands here; it must
    /// never be folded into the per-day window, which would silently cut the
    /// operator's allowance by a factor of 1440.
    pub requests_per_minute: Option<i64>,
    pub requests_per_day: Option<i64>,
    pub burst_limit: Option<i64>,
}

/// Prometheus gauge exposing Redis-backed rate-limit availability.
///
/// Set to `1` when the limiter is running in local fallback mode (Redis
/// unavailable or unconfigured) and `0` when the distributed store is active.
/// Alert on `cloudrouter_rate_limit_redis_degraded == 1` to catch silent
/// degradation of shared rate limiting across gateway nodes.
fn redis_degraded_gauge() -> IntGauge {
    static GAUGE: std::sync::OnceLock<IntGauge> = std::sync::OnceLock::new();
    GAUGE
        .get_or_init(|| {
            let gauge = IntGauge::with_opts(
                Opts::new(
                    "cloudrouter_rate_limit_redis_degraded",
                    "1 when the gateway rate limiter fell back to local per-node state, 0 otherwise.",
                )
                .namespace("cloudrouter"),
            )
            .expect("redis_degraded gauge");
            let _ = prometheus::register(Box::new(gauge.clone()));
            gauge
        })
        .clone()
}

pub struct GatewayInvocationRateLimiter {
    local: LocalGatewayInvocationRateLimiter,
    distributed: Option<Arc<dyn RateLimitStore>>,
    /// Estimated number of gateway instances sharing the limiter. When the
    /// local fallback is active, per-window quotas are divided by this value so
    /// a fleet of N nodes does not each allow the full configured quota.
    estimated_instance_count: u32,
}

impl std::fmt::Debug for GatewayInvocationRateLimiter {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("GatewayInvocationRateLimiter")
            .field("distributed_ha", &self.uses_distributed_ha())
            .field("estimated_instance_count", &self.estimated_instance_count)
            .finish()
    }
}

impl Default for GatewayInvocationRateLimiter {
    fn default() -> Self {
        Self::new()
    }
}

impl GatewayInvocationRateLimiter {
    pub fn new() -> Self {
        let limiter = Self {
            local: LocalGatewayInvocationRateLimiter::default(),
            distributed: None,
            estimated_instance_count: estimated_instance_count_from_env(),
        };
        // H-8: surface that the limiter is running without Redis.
        redis_degraded_gauge().set(1);
        limiter
    }

    pub fn try_with_redis_config(redis_config: Option<&RedisConfig>) -> Self {
        Self::try_with_redis_config_and_instances(redis_config, estimated_instance_count_from_env())
    }

    /// Build a limiter with an explicit `estimated_instance_count` used to
    /// tighten local-fallback quotas when Redis is unavailable.
    pub fn try_with_redis_config_and_instances(
        redis_config: Option<&RedisConfig>,
        estimated_instance_count: u32,
    ) -> Self {
        let estimated_instance_count = estimated_instance_count.max(1);
        let (distributed, degraded) = match redis_config {
            Some(config) => {
                let prefix = config.key_prefix().unwrap_or("cloudrouter").to_owned();
                match sdkwork_web_store_redis::shared_rate_limit_store(config.url(), prefix) {
                    Ok(store) => (Some(store), false),
                    Err(error) => {
                        tracing::warn!(
                            error = %error,
                            rate_limit_redis_degraded = 1,
                            "gateway rate-limit Redis store unavailable; falling back to local \
                             per-node state with quotas divided by estimated_instance_count={} \
                             (with 1 and multiple replicas each admits the full quota; set \
                             SDKWORK_CLOUDROUTER_PROVIDER_RATE_LIMIT_ESTIMATED_INSTANCE_COUNT \
                             or rate_limit.estimated_instance_count to the replica count)",
                            estimated_instance_count
                        );
                        (None, true)
                    }
                }
            }
            None => {
                tracing::warn!(
                    rate_limit_redis_degraded = 1,
                    estimated_instance_count,
                    "gateway rate limiter has no Redis config; running local per-node state \
                     (with estimated_instance_count=1 a multi-replica fleet admits the full \
                     configured quota per replica during degradation; set \
                     SDKWORK_CLOUDROUTER_PROVIDER_RATE_LIMIT_ESTIMATED_INSTANCE_COUNT or \
                     rate_limit.estimated_instance_count to the replica count)"
                );
                (None, true)
            }
        };
        // H-8: emit the Prometheus degraded marker for alerting.
        redis_degraded_gauge().set(if degraded { 1 } else { 0 });
        Self {
            local: LocalGatewayInvocationRateLimiter::default(),
            distributed,
            estimated_instance_count,
        }
    }

    pub fn uses_distributed_ha(&self) -> bool {
        self.distributed
            .as_ref()
            .is_some_and(|store| store.is_distributed_ha())
    }

    pub async fn check_and_record(
        &self,
        scope_key: &str,
        spec: &GatewayRateLimitSpec,
    ) -> Result<(), u64> {
        if let Some(limit) = spec.requests_per_second.filter(|value| *value > 0) {
            let effective_limit = spec
                .burst_limit
                .filter(|value| *value > 0)
                .map(|value| value.max(limit))
                .unwrap_or(limit);
            self.check_window(
                scope_key,
                "rps",
                ONE_SECOND,
                u32::try_from(effective_limit).unwrap_or(u32::MAX),
            )
            .await?
        }

        if let Some(limit) = spec.requests_per_minute.filter(|value| *value > 0) {
            self.check_window(
                scope_key,
                "rpm",
                ONE_MINUTE,
                u32::try_from(limit).unwrap_or(u32::MAX),
            )
            .await?
        }

        if let Some(limit) = spec.requests_per_day.filter(|value| *value > 0) {
            self.check_window(
                scope_key,
                "rpd",
                ONE_DAY,
                u32::try_from(limit).unwrap_or(u32::MAX),
            )
            .await?
        }

        Ok(())
    }

    async fn check_window(
        &self,
        scope_key: &str,
        window_suffix: &str,
        window: Duration,
        max_requests: u32,
    ) -> Result<(), u64> {
        if let Some(store) = self.distributed.as_ref() {
            let key = format!("{scope_key}:{window_suffix}");
            match store.check_and_record(&key, max_requests, window).await {
                Ok(()) => {
                    // The distributed decision is authoritative again: clear a
                    // degraded marker left by an earlier transient outage so the
                    // alert does not stay latched after recovery.
                    redis_degraded_gauge().set(0);
                    return Ok(());
                }
                Err(error) if error.kind == WebFrameworkErrorKind::RateLimitExceeded => {
                    return Err(window.as_secs().max(1));
                }
                Err(error) => {
                    // An infrastructure failure (Redis refused, timed out, or
                    // answered MISCONF because it cannot persist) is NOT a quota
                    // breach. Reporting it as one told callers "slow down" when
                    // the truth was "the limiter cannot decide", and the 429
                    // travelled up the agent turn path as a false provider
                    // throttle. Degrade to the local per-node window instead:
                    // the request still gets bounded, and the degradation is
                    // visible in the log and the Prometheus gauge.
                    tracing::warn!(
                        scope = %scope_key,
                        window = window_suffix,
                        retry_window_secs = window.as_secs().max(1),
                        error = %error.message,
                        rate_limit_redis_degraded = 1,
                        "gateway rate-limit store unavailable; enforcing the local \
                         per-node window instead of rejecting the invocation"
                    );
                    redis_degraded_gauge().set(1);
                }
            }
        }

        let buckets = match window_suffix {
            "rps" => &self.local.per_second,
            "rpm" => &self.local.per_minute,
            "rpd" => &self.local.per_day,
            _ => &self.local.per_second,
        };
        // H-8: tighten the local fallback quota by the estimated instance count
        // so N gateway nodes collectively stay close to the configured quota.
        let local_max = local_quota(max_requests, self.estimated_instance_count);
        self.check_local_window(buckets, scope_key, window, local_max)
    }

    fn check_local_window(
        &self,
        buckets: &DashMap<String, SlidingWindow>,
        scope_key: &str,
        window: Duration,
        max_requests: u32,
    ) -> Result<(), u64> {
        let now = Instant::now();
        // Stale-window eviction to bound memory, throttled to at most one
        // full-map sweep per sweep interval across all windows: the previous
        // every-request retain made each check O(scopes) as soon as more
        // than the threshold of scopes existed.
        if buckets.len() > LOCAL_RATE_LIMIT_SWEEP_THRESHOLD {
            let due = {
                let mut last = self
                    .local
                    .last_sweep_at
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                let due = last.is_none_or(|at| {
                    now.duration_since(at) >= LOCAL_RATE_LIMIT_SWEEP_INTERVAL
                });
                if due {
                    *last = Some(now);
                }
                due
            };
            if due {
                buckets.retain(|_, bucket| now.duration_since(bucket.window_started_at) < window);
            }
        }
        let mut entry = buckets
            .entry(scope_key.to_owned())
            .or_insert(SlidingWindow {
                window_started_at: now,
                used: 0,
            });
        let bucket = entry.value_mut();
        if now.duration_since(bucket.window_started_at) >= window {
            bucket.window_started_at = now;
            bucket.used = 0;
        }
        let retry_after = window
            .saturating_sub(now.duration_since(bucket.window_started_at))
            .as_secs()
            .max(1);
        if bucket.used >= max_requests {
            return Err(retry_after);
        }
        bucket.used = bucket.used.saturating_add(1);
        Ok(())
    }
}

/// Divide a global quota by the estimated instance count for local fallback.
///
/// Always returns at least 1 so a single tenant can still make progress, but
/// caps the per-node allowance so a fleet does not multiply the configured
/// quota when Redis is down.
fn local_quota(global_quota: u32, estimated_instance_count: u32) -> u32 {
    let divisor = estimated_instance_count.max(1);
    (global_quota / divisor).max(1)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn gateway_rate_limiter_blocks_after_rps_exceeded() {
        let limiter = GatewayInvocationRateLimiter::new();
        let spec = GatewayRateLimitSpec {
            requests_per_second: Some(2),
            requests_per_minute: None,
            requests_per_day: None,
            burst_limit: None,
        };
        assert!(limiter.check_and_record("api-key:1", &spec).await.is_ok());
        assert!(limiter.check_and_record("api-key:1", &spec).await.is_ok());
        assert!(limiter.check_and_record("api-key:1", &spec).await.is_err());
    }

    /// A Redis failure must never be reported as a quota breach.
    ///
    /// The production incident: a transient store error surfaced as
    /// `429 gateway invocation rate limit exceeded` while the caller had made a
    /// single request that second. The degraded path must admit the invocation
    /// under the local per-node window and keep bounding it there.
    #[tokio::test]
    async fn store_failure_enforces_the_local_window_instead_of_rate_limiting() {
        struct FailingRateLimitStore;

        #[async_trait::async_trait]
        impl sdkwork_web_core::RateLimitStore for FailingRateLimitStore {
            fn is_distributed_ha(&self) -> bool {
                true
            }

            async fn check_and_record(
                &self,
                _key: &str,
                _max_requests: u32,
                _window: Duration,
            ) -> Result<(), sdkwork_web_core::WebFrameworkError> {
                Err(sdkwork_web_core::WebFrameworkError::dependency_unavailable(
                    "redis is unavailable",
                ))
            }
        }

        let limiter = GatewayInvocationRateLimiter {
            local: LocalGatewayInvocationRateLimiter::default(),
            distributed: Some(Arc::new(FailingRateLimitStore)),
            estimated_instance_count: 1,
        };
        let spec = GatewayRateLimitSpec {
            requests_per_second: Some(2),
            requests_per_minute: None,
            requests_per_day: None,
            burst_limit: None,
        };

        // The store errors on every call; the local window still admits two
        // requests and bounds the third.
        assert!(limiter
            .check_and_record("auth-token:1:2", &spec)
            .await
            .is_ok());
        assert!(limiter
            .check_and_record("auth-token:1:2", &spec)
            .await
            .is_ok());
        assert!(limiter
            .check_and_record("auth-token:1:2", &spec)
            .await
            .is_err());
    }

    /// A per-minute rule must use a minute window, not the daily one.
    #[tokio::test]
    async fn per_minute_quota_is_enforced_on_a_minute_window() {
        let limiter = GatewayInvocationRateLimiter::new();
        let spec = GatewayRateLimitSpec {
            requests_per_second: None,
            requests_per_minute: Some(1),
            requests_per_day: None,
            burst_limit: None,
        };
        assert!(limiter.check_and_record("api-key:rpm", &spec).await.is_ok());
        assert!(limiter.check_and_record("api-key:rpm", &spec).await.is_err());
    }

    #[test]
    fn gateway_rate_limiter_without_redis_is_not_distributed_ha() {
        let limiter = GatewayInvocationRateLimiter::new();
        assert!(!limiter.uses_distributed_ha());
    }

    #[test]
    fn local_quota_divides_by_estimated_instance_count() {
        // 100 RPS shared across 4 nodes -> 25 RPS per node.
        assert_eq!(local_quota(100, 4), 25);
        // A single node keeps the full quota.
        assert_eq!(local_quota(100, 1), 100);
        // Always allow at least 1 request so a tenant can make progress.
        assert_eq!(local_quota(0, 4), 1);
        // Zero-instance estimate is guarded to divisor 1.
        assert_eq!(local_quota(100, 0), 100);
    }

    #[tokio::test]
    async fn local_fallback_tightens_quota_by_instance_count() {
        let limiter = GatewayInvocationRateLimiter::try_with_redis_config_and_instances(None, 2);
        let spec = GatewayRateLimitSpec {
            requests_per_second: Some(4),
            requests_per_minute: None,
            requests_per_day: None,
            burst_limit: None,
        };
        // 4 RPS global / 2 instances = 2 per node.
        assert!(limiter.check_and_record("api-key:2", &spec).await.is_ok());
        assert!(limiter.check_and_record("api-key:2", &spec).await.is_ok());
        // Third request in the same second exceeds the per-node allowance.
        assert!(limiter.check_and_record("api-key:2", &spec).await.is_err());
    }

    /// Verify the DashMap-backed limiter stays correct under concurrent access
    /// from many scope keys. This exercises the sharded structure replacing
    /// the previous `Mutex<HashMap>` and guards against regressions that would
    /// either over-admit (data race on `used`) or under-admit (panic/deadlock).
    #[tokio::test]
    async fn local_limiter_handles_concurrent_distinct_scope_keys() {
        let limiter = Arc::new(GatewayInvocationRateLimiter::new());
        let spec = Arc::new(GatewayRateLimitSpec {
            requests_per_second: Some(2),
            requests_per_minute: None,
            requests_per_day: None,
            burst_limit: None,
        });
        let mut handles = Vec::new();
        for key in 0..32 {
            let limiter = limiter.clone();
            let spec = spec.clone();
            handles.push(tokio::spawn(async move {
                let scope = format!("api-key:concurrent:{key}");
                // Each scope key has its own 2-RPS budget; both must succeed.
                assert!(limiter.check_and_record(&scope, &spec).await.is_ok());
                assert!(limiter.check_and_record(&scope, &spec).await.is_ok());
                // Third call in the same second must be denied.
                assert!(limiter.check_and_record(&scope, &spec).await.is_err());
            }));
        }
        for handle in handles {
            handle.await.expect("concurrent rate-limit task panicked");
        }
    }
}
