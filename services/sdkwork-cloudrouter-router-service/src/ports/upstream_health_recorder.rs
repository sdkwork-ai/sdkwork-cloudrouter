//! Upstream health write-back port.
//!
//! The main invocation pipeline records circuit outcomes in memory/Redis,
//! but the durable health tables (`ai_upstream_account_health_state`,
//! `ai_upstream_supplier_endpoint_health_state`) that snapshot routing and
//! admin dashboards read were only written by the legacy relay telemetry
//! plugin — so DB-backed health misreported main-path account health and
//! snapshot filtering could act on stale manual marks. This port lets the
//! pipeline persist the same outcome facts the circuit breaker consumed.

use std::future::Future;
use std::pin::Pin;

use crate::domain::DomainResult;

/// One final upstream outcome to persist into the health-state tables.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UpstreamHealthOutcome {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub account_id: i64,
    /// Resolved provider base URL of the dispatched candidate; the
    /// Postgres implementation resolves the endpoint health row through
    /// the same account→endpoint join the legacy plugin used.
    pub base_url: Option<String>,
    pub success: bool,
    pub latency_ms: Option<i64>,
    /// Account's own circuit failure threshold (already resolved by the
    /// caller); the health row flips to unhealthy at this streak.
    pub failure_threshold: u32,
}

pub type UpstreamHealthRecordFuture<'a> =
    Pin<Box<dyn Future<Output = DomainResult<()>> + Send + 'a>>;

pub trait UpstreamHealthRecorder: Send + Sync {
    fn record_outcome<'a>(
        &'a self,
        outcome: UpstreamHealthOutcome,
    ) -> UpstreamHealthRecordFuture<'a>;
}
