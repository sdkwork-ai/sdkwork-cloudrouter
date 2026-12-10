use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use sdkwork_cloudrouter_config::RedisConfig;

use super::{
    Invocation, InvocationError, InvocationErrorKind, InvocationFuture, InvocationInterceptor,
    InvocationRouteAttempt, InvocationRouteCandidate,
};
use crate::ports::{UpstreamHealthOutcome, UpstreamHealthRecorder};

/// Circuit breaker state machine.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CircuitState {
    /// Normal operation — all calls allowed.
    Closed,
    /// Provider is failing — calls rejected for `open_duration`.
    Open,
    /// Probing provider recovery — limited calls allowed.
    HalfOpen,
}

impl CircuitState {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Closed => "closed",
            Self::Open => "open",
            Self::HalfOpen => "half_open",
        }
    }

    pub fn from_str(s: &str) -> Self {
        match s {
            "open" => Self::Open,
            "half_open" => Self::HalfOpen,
            _ => Self::Closed,
        }
    }
}

fn observe_circuit_breaker_transition(backend: &'static str, from: CircuitState, to: CircuitState) {
    if from == to {
        return;
    }
    circuit_breaker_transition_counter()
        .with_label_values(&[backend, from.as_str(), to.as_str()])
        .inc();
}

fn observe_circuit_breaker_rejection(backend: &'static str, reason: &'static str, count: usize) {
    if count == 0 {
        return;
    }
    circuit_breaker_rejection_counter()
        .with_label_values(&[backend, reason])
        .inc_by(u64::try_from(count).unwrap_or(u64::MAX));
}

fn observe_circuit_breaker_degraded(operation: &'static str, fail_open: bool) {
    circuit_breaker_degraded_counter()
        .with_label_values(&[
            operation,
            if fail_open {
                "fail_open"
            } else {
                "fail_closed"
            },
        ])
        .inc();
}

fn circuit_breaker_transition_counter() -> prometheus::IntCounterVec {
    static METRIC: OnceLock<prometheus::IntCounterVec> = OnceLock::new();
    METRIC
        .get_or_init(|| {
            let metric = prometheus::IntCounterVec::new(
                prometheus::Opts::new(
                    "cloudrouter_circuit_breaker_transitions_total",
                    "Circuit breaker state transitions by coordination backend.",
                ),
                &["backend", "from", "to"],
            )
            .expect("circuit breaker transition metric");
            let _ = prometheus::register(Box::new(metric.clone()));
            metric
        })
        .clone()
}

fn circuit_breaker_rejection_counter() -> prometheus::IntCounterVec {
    static METRIC: OnceLock<prometheus::IntCounterVec> = OnceLock::new();
    METRIC
        .get_or_init(|| {
            let metric = prometheus::IntCounterVec::new(
                prometheus::Opts::new(
                    "cloudrouter_circuit_breaker_rejections_total",
                    "Provider account call permits rejected by circuit breakers.",
                ),
                &["backend", "reason"],
            )
            .expect("circuit breaker rejection metric");
            let _ = prometheus::register(Box::new(metric.clone()));
            metric
        })
        .clone()
}

fn circuit_breaker_degraded_counter() -> prometheus::IntCounterVec {
    static METRIC: OnceLock<prometheus::IntCounterVec> = OnceLock::new();
    METRIC
        .get_or_init(|| {
            let metric = prometheus::IntCounterVec::new(
                prometheus::Opts::new(
                    "cloudrouter_circuit_breaker_degraded_total",
                    "Distributed circuit breaker coordination failures by operation and fallback mode.",
                ),
                &["operation", "mode"],
            )
            .expect("circuit breaker degraded metric");
            let _ = prometheus::register(Box::new(metric.clone()));
            metric
        })
        .clone()
}

/// Consecutive provider rate limits before the account is cooled down.
///
/// A rate limit is a capacity signal, not a transport fault: it gets its own
/// streak so a 429 burst does not borrow the fault threshold, and the resulting
/// cool-down is short because the provider will accept traffic again soon.
const RATE_LIMIT_FAILURE_THRESHOLD: u32 = 3;
const RATE_LIMIT_OPEN_DURATION: Duration = Duration::from_secs(15);

#[derive(Debug)]
struct CircuitEntry {
    state: CircuitState,
    consecutive_failures: u32,
    consecutive_rate_limits: u32,
    consecutive_successes: u32,
    opened_at: Option<Instant>,
    /// Cool-down for the current open window: the fault duration for transport
    /// failures, the shorter rate-limit duration when 429s opened it.
    open_for: Duration,
    half_open_probes: u32,
}

impl CircuitEntry {
    fn closed() -> Self {
        Self {
            state: CircuitState::Closed,
            consecutive_failures: 0,
            consecutive_rate_limits: 0,
            consecutive_successes: 0,
            opened_at: None,
            open_for: Duration::ZERO,
            half_open_probes: 0,
        }
    }
}

/// Circuit breaker statistics for monitoring and metrics.
#[derive(Debug, Clone)]
pub struct CircuitBreakerStats {
    pub account_id: i64,
    pub state: CircuitState,
    pub consecutive_failures: u32,
    pub consecutive_successes: u32,
    pub total_failures: u64,
    pub total_successes: u64,
    pub last_state_change: Option<std::time::SystemTime>,
}

/// Result of reserving one call slot in a circuit breaker.
///
/// A half-open probe is a lease: if the candidate is filtered out later in the
/// pipeline and never dispatched, the lease must be released so recovery probes
/// cannot be stranded by unused fallback candidates.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CircuitCallPermit {
    Rejected,
    Closed,
    HalfOpenProbe,
    /// The distributed coordination store could not answer (connection lost,
    /// command timed out, Redis unavailable). Distinct from `Rejected`: the
    /// caller must not report "circuit open" for this candidate, it must apply
    /// the fail-open/fail-closed policy or its per-node fallback.
    CoordinationUnavailable,
}

impl CircuitCallPermit {
    fn is_allowed(self) -> bool {
        matches!(self, Self::Closed | Self::HalfOpenProbe)
    }
}

impl CircuitBreakerStats {
    fn new(account_id: i64) -> Self {
        Self {
            account_id,
            state: CircuitState::Closed,
            consecutive_failures: 0,
            consecutive_successes: 0,
            total_failures: 0,
            total_successes: 0,
            last_state_change: Some(std::time::SystemTime::now()),
        }
    }
}

/// Configuration for the circuit breaker interceptor.
#[derive(Debug, Clone)]
pub struct CircuitBreakerConfig {
    /// Consecutive failures before opening the circuit.
    pub failure_threshold: u32,
    /// How long the circuit stays open before transitioning to half-open.
    pub open_duration: Duration,
    /// Maximum probe calls allowed in half-open state.
    pub half_open_max_probes: u32,
    /// Consecutive successes in half-open required to close the circuit.
    pub success_threshold: u32,
    /// Whether to fail-open or fail-closed when the distributed state store is
    /// unavailable.
    ///
    /// Defaults to `false` (fail-closed): when Redis is unreachable the breaker
    /// falls back to the per-node in-memory circuit map instead of blanket
    /// rejecting every candidate. That keeps one dead Redis link from taking
    /// the whole routing pool down while still rejecting accounts whose local
    /// circuit is genuinely open. `true` allows calls during coordination
    /// failure (explicit operator policy).
    pub fail_open: bool,
}

impl Default for CircuitBreakerConfig {
    fn default() -> Self {
        Self {
            failure_threshold: 5,
            open_duration: Duration::from_secs(30),
            half_open_max_probes: 3,
            success_threshold: 2,
            // C-4: fail-closed by default. Fail-open masks provider failures
            // during Redis outages and must only be enabled deliberately.
            fail_open: false,
        }
    }
}

/// Circuit breaker interceptor — prevents cascading failures by tracking
/// per-channel provider health and rejecting calls to failing channels.
///
/// Placed after `RoutePlanning` so it can inspect and filter the route plan's
/// candidate list. Candidates with open circuits are removed before dispatch.
///
/// # State Machine
///
/// ```text
///                  consecutive_failures >= threshold
///     Closed ────────────────────────────────────────────► Open
///       ▲                                                  │
///       │                                                  │
///       │  consecutive_successes >= threshold              │ cool-down elapsed
///       │                                                  ▼
///       │  (after N successful probes)              HalfOpen
///       └──────────────────────────────────────────────────┘
/// ```
///
/// # Distributed HA
///
/// In multi-node deployments, pass a `RedisConfig` to
/// [`try_with_redis_config`](Self::try_with_redis_config) to enable
/// Redis-backed circuit state sharing. When Redis is not configured, the
/// interceptor uses a per-node in-memory state map — this is acceptable for
/// desktop/development mode but **not** for production server deployments.
///
/// Redis implementation uses Lua scripts for atomic state transitions to
/// prevent race conditions across multiple gateway nodes.
#[derive(Clone)]
pub struct CircuitBreakerInterceptor {
    circuits: Arc<Mutex<HashMap<i64, CircuitEntry>>>,
    stats: Arc<Mutex<HashMap<i64, CircuitBreakerStats>>>,
    config: CircuitBreakerConfig,
    distributed: Option<Arc<dyn CircuitBreakerStateStore>>,
    distributed_required: bool,
    /// Durable health write-back (`ai_upstream_*_health_state`). When set,
    /// final route outcomes are persisted alongside the circuit recording
    /// so snapshot routing and admin dashboards see main-path health.
    /// Best-effort: failures log and never fail the request.
    health_recorder: Option<Arc<dyn UpstreamHealthRecorder>>,
}

/// Upper bound for the per-node fallback maps (desktop/development mode, where
/// no distributed store is configured). Absent means "closed / no statistics",
/// so dropping closed circuits and skipping untracked stats keeps the maps
/// bounded across long-lived processes with many historical account ids
/// without changing any permit decision.
const MAX_LOCAL_CIRCUIT_ENTRIES: usize = 10_000;

/// Prepares an insert for `account_id`: evicts closed circuits at capacity and
/// returns `false` when the map is saturated with live circuits, in which case
/// the caller falls back to absent-entry semantics (closed / not tracked).
fn reserve_circuit_entry(circuits: &mut HashMap<i64, CircuitEntry>, account_id: i64) -> bool {
    if circuits.contains_key(&account_id) {
        return true;
    }
    if circuits.len() >= MAX_LOCAL_CIRCUIT_ENTRIES {
        circuits.retain(|_, entry| entry.state != CircuitState::Closed);
        if circuits.len() >= MAX_LOCAL_CIRCUIT_ENTRIES {
            return false;
        }
    }
    true
}

/// Bounded stats accessor: telemetry for untracked accounts is dropped at
/// capacity instead of growing the map without a limit.
fn bounded_stats_entry(
    stats: &mut HashMap<i64, CircuitBreakerStats>,
    account_id: i64,
) -> Option<&mut CircuitBreakerStats> {
    if stats.len() >= MAX_LOCAL_CIRCUIT_ENTRIES && !stats.contains_key(&account_id) {
        return None;
    }
    Some(
        stats
            .entry(account_id)
            .or_insert_with(|| CircuitBreakerStats::new(account_id)),
    )
}

/// Trait for distributed circuit breaker state management.
///
/// Implementations must be safe for concurrent access across nodes.
#[async_trait::async_trait]
pub trait CircuitBreakerStateStore: Send + Sync {
    /// Atomically reserves a call slot for `account_id`.
    async fn acquire_call_permit(&self, account_id: i64) -> CircuitCallPermit;

    /// Releases a half-open probe that was reserved but never dispatched.
    async fn release_half_open_probe(&self, account_id: i64);

    /// Record a successful call for `account_id`.
    async fn record_success(&self, account_id: i64);

    /// Record a failed call for `account_id`, opening the circuit once
    /// consecutive failures reach the account's own failure threshold
    /// (from `ai_upstream_account.circuit_breaker_policy`, resolved by the
    /// caller; the interceptor default when the account has no policy).
    async fn record_failure(&self, account_id: i64, failure_threshold: u32);

    /// Record a provider rate-limit rejection (HTTP 429) for `account_id`.
    ///
    /// A rate limit is a capacity signal, not a transport fault, so stores that
    /// can distinguish it keep a separate streak and a shorter cool-down. The
    /// default keeps the conservative behavior (count it as a failure with
    /// the account's failure threshold) for stores that cannot.
    async fn record_rate_limit(&self, account_id: i64, failure_threshold: u32) {
        self.record_failure(account_id, failure_threshold).await;
    }

    /// Get current state for a channel.
    async fn get_state(&self, account_id: i64) -> CircuitState;

    /// Reset circuit breaker for a channel.
    async fn reset(&self, account_id: i64);

    fn is_distributed_ha(&self) -> bool;
}

impl CircuitBreakerInterceptor {
    pub fn new(config: CircuitBreakerConfig) -> Self {
        Self {
            circuits: Arc::new(Mutex::new(HashMap::new())),
            stats: Arc::new(Mutex::new(HashMap::new())),
            config,
            distributed: None,
            distributed_required: false,
            health_recorder: None,
        }
    }

    /// Attach the durable health write-back recorder (see field docs).
    #[must_use]
    pub fn with_health_recorder(
        mut self,
        recorder: Arc<dyn UpstreamHealthRecorder>,
    ) -> Self {
        self.health_recorder = Some(recorder);
        self
    }

    /// Attempt to create an interceptor with Redis-backed distributed state.
    ///
    /// When `redis_config` is `Some`, distributed coordination is mandatory.
    /// Invalid Redis configuration is retained as an unavailable coordination
    /// state and follows `config.fail_open`; it never silently falls back to a
    /// per-node circuit map. `None` selects the local desktop/development mode.
    pub fn try_with_redis_config(
        config: CircuitBreakerConfig,
        redis_config: Option<&RedisConfig>,
    ) -> Self {
        let (distributed, distributed_required) = match redis_config {
            Some(rc) => {
                let url = rc.url();
                let prefix = rc.key_prefix().unwrap_or("cloudrouter").to_owned();
                match RedisCircuitBreakerStore::try_new(url, &prefix, &config) {
                    Ok(store) => {
                        let store = Arc::new(store);
                        start_redis_keepalive(Arc::downgrade(&store));
                        (Some(store as Arc<dyn CircuitBreakerStateStore>), true)
                    }
                    Err(error) => {
                        observe_circuit_breaker_degraded("configuration", config.fail_open);
                        tracing::error!(
                            error = %error,
                            circuit_breaker_coordination_unavailable = 1,
                            "circuit breaker Redis configuration is invalid; distributed \
                             coordination is fail_closed={}",
                            !config.fail_open
                        );
                        (None, true)
                    }
                }
            }
            None => (None, false),
        };
        Self {
            circuits: Arc::new(Mutex::new(HashMap::new())),
            stats: Arc::new(Mutex::new(HashMap::new())),
            config,
            distributed,
            distributed_required,
            health_recorder: None,
        }
    }

    /// Returns `true` when a distributed (Redis-backed) store is active.
    pub fn uses_distributed_ha(&self) -> bool {
        self.distributed
            .as_ref()
            .is_some_and(|store| store.is_distributed_ha())
    }

    /// Get current state of a circuit breaker.
    pub fn get_state(&self, account_id: i64) -> CircuitState {
        let circuits = match self.circuits.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        circuits
            .get(&account_id)
            .map(|e| e.state)
            .unwrap_or(CircuitState::Closed)
    }

    /// Get statistics for all circuit breakers.
    pub fn get_all_stats(&self) -> Vec<CircuitBreakerStats> {
        let stats = match self.stats.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        stats.values().cloned().collect()
    }

    /// Get statistics for a specific circuit breaker.
    pub fn get_stats(&self, account_id: i64) -> Option<CircuitBreakerStats> {
        let stats = match self.stats.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        stats.get(&account_id).cloned()
    }

    /// Reset circuit breaker for a channel.
    pub fn reset(&self, account_id: i64) {
        let mut circuits = match self.circuits.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        let previous_state = circuits
            .get(&account_id)
            .map(|entry| entry.state)
            .unwrap_or(CircuitState::Closed);
        if let Some(entry) = circuits.get_mut(&account_id) {
            *entry = CircuitEntry::closed();
        }
        drop(circuits);
        if previous_state != CircuitState::Closed {
            self.record_state_change(account_id, previous_state, CircuitState::Closed);
        }
    }

    /// Returns `true` if the circuit for `account_id` allows a call.
    /// Transitions Open → HalfOpen if the cool-down has elapsed.
    fn acquire_call_permit(&self, account_id: i64) -> CircuitCallPermit {
        let mut circuits = match self.circuits.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        if !reserve_circuit_entry(&mut circuits, account_id) {
            return CircuitCallPermit::Closed;
        }
        let entry = circuits
            .entry(account_id)
            .or_insert_with(CircuitEntry::closed);
        match entry.state {
            CircuitState::Closed => CircuitCallPermit::Closed,
            CircuitState::Open => {
                let open_for = if entry.open_for.is_zero() {
                    self.config.open_duration
                } else {
                    entry.open_for
                };
                let should_transition = entry
                    .opened_at
                    .is_some_and(|opened| opened.elapsed() >= open_for);
                if should_transition {
                    if self.config.half_open_max_probes == 0 {
                        observe_circuit_breaker_rejection("local", "probes_disabled", 1);
                        return CircuitCallPermit::Rejected;
                    }
                    entry.state = CircuitState::HalfOpen;
                    entry.half_open_probes = 1;
                    entry.consecutive_successes = 0;
                    self.record_state_change(
                        account_id,
                        CircuitState::Open,
                        CircuitState::HalfOpen,
                    );
                    tracing::debug!(account_id, "circuit breaker transitioned open -> half_open");
                    CircuitCallPermit::HalfOpenProbe
                } else {
                    observe_circuit_breaker_rejection("local", "open", 1);
                    CircuitCallPermit::Rejected
                }
            }
            CircuitState::HalfOpen => {
                if entry.half_open_probes >= self.config.half_open_max_probes {
                    observe_circuit_breaker_rejection("local", "probe_limit", 1);
                    CircuitCallPermit::Rejected
                } else {
                    entry.half_open_probes = entry.half_open_probes.saturating_add(1);
                    CircuitCallPermit::HalfOpenProbe
                }
            }
        }
    }

    #[cfg(test)]
    fn allow_call(&self, account_id: i64) -> bool {
        self.acquire_call_permit(account_id).is_allowed()
    }

    /// Permit to use when the distributed store cannot answer.
    ///
    /// - fail-open: allow the call (explicit operator policy);
    /// - fail-closed: consult the per-node circuit map. Rejecting every
    ///   candidate because Redis is unreachable would turn one infrastructure
    ///   blip into a total routing outage, while the local map still protects
    ///   the upstream from a persistently failing account.
    fn permit_when_coordination_unavailable(&self, account_id: i64) -> CircuitCallPermit {
        if self.config.fail_open {
            CircuitCallPermit::Closed
        } else {
            self.acquire_call_permit(account_id)
        }
    }

    /// Fallback permit plus the bookkeeping that binds the account's outcome to
    /// the local map (the distributed store must not be called again for it).
    fn coordination_fallback_permit(
        &self,
        account_id: i64,
        fallback_accounts: &mut Vec<i64>,
    ) -> CircuitCallPermit {
        let permit = self.permit_when_coordination_unavailable(account_id);
        if permit != CircuitCallPermit::Rejected && !fallback_accounts.contains(&account_id) {
            observe_circuit_breaker_degraded("acquire_fallback", self.config.fail_open);
            fallback_accounts.push(account_id);
        }
        permit
    }

    fn release_half_open_probe(&self, account_id: i64) {
        let mut circuits = match self.circuits.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        if let Some(entry) = circuits.get_mut(&account_id) {
            if entry.state == CircuitState::HalfOpen {
                entry.half_open_probes = entry.half_open_probes.saturating_sub(1);
            }
        }
    }

    fn record_success(&self, account_id: i64) {
        let mut circuits = match self.circuits.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        if !reserve_circuit_entry(&mut circuits, account_id) {
            self.record_success_metric(account_id);
            return;
        }
        let entry = circuits
            .entry(account_id)
            .or_insert_with(CircuitEntry::closed);
        match entry.state {
            CircuitState::Closed => {
                entry.consecutive_failures = 0;
                entry.consecutive_rate_limits = 0;
                entry.consecutive_successes = entry.consecutive_successes.saturating_add(1);
            }
            CircuitState::HalfOpen => {
                entry.half_open_probes = entry.half_open_probes.saturating_sub(1);
                entry.consecutive_successes = entry.consecutive_successes.saturating_add(1);
                if entry.consecutive_successes >= self.config.success_threshold {
                    *entry = CircuitEntry::closed();
                    self.record_state_change(
                        account_id,
                        CircuitState::HalfOpen,
                        CircuitState::Closed,
                    );
                    tracing::info!(
                        account_id,
                        "circuit breaker transitioned half_open -> closed"
                    );
                }
            }
            CircuitState::Open => {}
        }
        self.record_success_metric(account_id);
    }

    fn record_failure(&self, account_id: i64, failure_threshold: u32) {
        let mut circuits = match self.circuits.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        if !reserve_circuit_entry(&mut circuits, account_id) {
            self.record_failure_metric(account_id);
            return;
        }
        let entry = circuits
            .entry(account_id)
            .or_insert_with(CircuitEntry::closed);
        match entry.state {
            CircuitState::Closed => {
                entry.consecutive_failures = entry.consecutive_failures.saturating_add(1);
                entry.consecutive_successes = 0;
                if entry.consecutive_failures >= failure_threshold.max(1) {
                    entry.state = CircuitState::Open;
                    entry.opened_at = Some(Instant::now());
                    entry.open_for = self.config.open_duration;
                    entry.half_open_probes = 0;
                    self.record_state_change(account_id, CircuitState::Closed, CircuitState::Open);
                    tracing::warn!(
                        account_id,
                        failures = entry.consecutive_failures,
                        "circuit breaker opened for channel"
                    );
                }
            }
            CircuitState::HalfOpen => {
                entry.state = CircuitState::Open;
                entry.opened_at = Some(Instant::now());
                entry.open_for = self.config.open_duration;
                entry.half_open_probes = 0;
                entry.consecutive_successes = 0;
                self.record_state_change(account_id, CircuitState::HalfOpen, CircuitState::Open);
                tracing::warn!(
                    account_id,
                    "circuit breaker re-opened from half-open due to probe failure"
                );
            }
            CircuitState::Open => {
                entry.opened_at = Some(Instant::now());
                entry.open_for = self.config.open_duration;
            }
        }
        self.record_failure_metric(account_id);
    }

    /// Records a provider rate-limit rejection (HTTP 429).
    ///
    /// The account is saturated, not broken: 429s accumulate on their own streak
    /// and open a short cool-down instead of consuming the transport-fault
    /// budget. Mixing the two made a single busy tenant (or model) push a
    /// perfectly healthy account into the fault window for every other caller.
    fn record_rate_limit(&self, account_id: i64) {
        let mut circuits = match self.circuits.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        if !reserve_circuit_entry(&mut circuits, account_id) {
            self.record_failure_metric(account_id);
            return;
        }
        let entry = circuits
            .entry(account_id)
            .or_insert_with(CircuitEntry::closed);
        match entry.state {
            CircuitState::Closed => {
                entry.consecutive_rate_limits = entry.consecutive_rate_limits.saturating_add(1);
                entry.consecutive_successes = 0;
                if entry.consecutive_rate_limits >= RATE_LIMIT_FAILURE_THRESHOLD {
                    entry.state = CircuitState::Open;
                    entry.opened_at = Some(Instant::now());
                    entry.open_for = RATE_LIMIT_OPEN_DURATION;
                    entry.half_open_probes = 0;
                    self.record_state_change(account_id, CircuitState::Closed, CircuitState::Open);
                    tracing::warn!(
                        account_id,
                        rate_limits = entry.consecutive_rate_limits,
                        open_for_secs = RATE_LIMIT_OPEN_DURATION.as_secs(),
                        "circuit breaker opened for a rate-limited channel"
                    );
                }
            }
            CircuitState::HalfOpen => {
                entry.state = CircuitState::Open;
                entry.opened_at = Some(Instant::now());
                entry.open_for = RATE_LIMIT_OPEN_DURATION;
                entry.half_open_probes = 0;
                entry.consecutive_successes = 0;
                self.record_state_change(account_id, CircuitState::HalfOpen, CircuitState::Open);
                tracing::warn!(
                    account_id,
                    "circuit breaker re-opened from half-open after a rate-limited probe"
                );
            }
            CircuitState::Open => {
                entry.opened_at = Some(Instant::now());
                entry.open_for = RATE_LIMIT_OPEN_DURATION;
            }
        }
        self.record_failure_metric(account_id);
    }

    fn record_state_change(
        &self,
        account_id: i64,
        previous_state: CircuitState,
        new_state: CircuitState,
    ) {
        observe_circuit_breaker_transition("local", previous_state, new_state);
        let mut stats = match self.stats.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        if let Some(stat) = bounded_stats_entry(&mut stats, account_id) {
            stat.state = new_state;
            stat.last_state_change = Some(std::time::SystemTime::now());
        }
    }

    fn record_success_metric(&self, account_id: i64) {
        let mut stats = match self.stats.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        if let Some(stat) = bounded_stats_entry(&mut stats, account_id) {
            stat.total_successes = stat.total_successes.saturating_add(1);
            stat.consecutive_successes = stat.consecutive_successes.saturating_add(1);
            stat.consecutive_failures = 0;
        }
    }

    fn record_failure_metric(&self, account_id: i64) {
        let mut stats = match self.stats.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };
        if let Some(stat) = bounded_stats_entry(&mut stats, account_id) {
            stat.total_failures = stat.total_failures.saturating_add(1);
            stat.consecutive_failures = stat.consecutive_failures.saturating_add(1);
            stat.consecutive_successes = 0;
        }
    }

    async fn record_final_route_attempts(
        &self,
        attempts: &[InvocationRouteAttempt],
        fallback_accounts: &[i64],
        tenant_id: i64,
        organization_id: i64,
        candidates: &[InvocationRouteCandidate],
    ) {
        // Treat retries on one channel as a single circuit outcome. This preserves a final
        // success after an in-request retry, while still recording a failed primary channel
        // when a later fallback channel succeeds.
        for attempt in final_channel_attempts(attempts) {
            // Deterministic client rejections (4xx except 429) — invalid
            // credentials, permissions, missing resources — are configuration
            // problems, not transient upstream faults: tripping the circuit
            // on them would lock out an otherwise healthy account until the
            // cooling window expires. Keep the outcome neutral so the breaker
            // only reacts to transport/5xx/429-style failures.
            let client_rejection = attempt_is_client_rejection(attempt);
            let local_fallback = fallback_accounts.contains(&attempt.account_id);
            // Per-account policy when the catalog snapshot carries one;
            // otherwise the interceptor-wide configured default.
            let failure_threshold = attempt
                .circuit_failure_threshold
                .unwrap_or(self.config.failure_threshold);
            if attempt.success {
                if local_fallback {
                    self.record_success(attempt.account_id);
                } else if let Some(store) = self.distributed.as_ref() {
                    store.record_success(attempt.account_id).await;
                } else if self.distributed_required {
                    observe_circuit_breaker_degraded("record_success", self.config.fail_open);
                } else {
                    self.record_success(attempt.account_id);
                }
            } else if client_rejection {
                continue;
            } else if attempt.status_code == Some(429) {
                // Rate limits are capacity pressure, not transport faults: they
                // get their own streak and a shorter cool-down so one saturated
                // tenant or model cannot open the account's fault window.
                if local_fallback {
                    self.record_rate_limit(attempt.account_id);
                } else if let Some(store) = self.distributed.as_ref() {
                    store
                        .record_rate_limit(attempt.account_id, failure_threshold)
                        .await;
                } else if self.distributed_required {
                    observe_circuit_breaker_degraded("record_rate_limit", self.config.fail_open);
                } else {
                    self.record_rate_limit(attempt.account_id);
                }
            } else if local_fallback {
                self.record_failure(attempt.account_id, failure_threshold);
            } else if let Some(store) = self.distributed.as_ref() {
                store
                    .record_failure(attempt.account_id, failure_threshold)
                    .await;
            } else if self.distributed_required {
                observe_circuit_breaker_degraded("record_failure", self.config.fail_open);
            } else {
                self.record_failure(attempt.account_id, failure_threshold);
            }
            // Durable health write-back (best-effort, mirrors the legacy
            // telemetry plugin): persist the same final outcome the circuit
            // consumed so DB health_state tracks the main pipeline. Client
            // rejections `continue`d above stay neutral here too; 429s are
            // recorded as faults for health (legacy parity) even though the
            // circuit keeps their separate streak.
            if let Some(recorder) = self.health_recorder.as_ref() {
                let outcome = UpstreamHealthOutcome {
                    tenant_id,
                    organization_id,
                    account_id: attempt.account_id,
                    base_url: candidates
                        .get(attempt.candidate_index)
                        .and_then(|candidate| candidate.base_url.clone()),
                    success: attempt.success,
                    latency_ms: attempt.latency_ms,
                    failure_threshold,
                };
                if let Err(error) = recorder.record_outcome(outcome).await {
                    tracing::warn!(
                        error = %error,
                        account_id = attempt.account_id,
                        "failed to persist upstream health outcome"
                    );
                }
            }
        }
    }

    async fn finalize_route_attempts(&self, invocation: &mut Invocation) {
        if invocation.routing.circuit_breaker_finalized {
            return;
        }
        invocation.routing.circuit_breaker_finalized = true;
        let fallback_accounts = invocation.routing.circuit_local_fallback_accounts.clone();

        let empty_candidates: &[InvocationRouteCandidate] = &[];
        let candidates = invocation
            .routing
            .route_plan
            .as_ref()
            .map(|plan| plan.candidates.as_slice())
            .unwrap_or(empty_candidates);
        self.record_final_route_attempts(
            &invocation.routing.attempted_routes,
            &fallback_accounts,
            invocation.subject.tenant_id,
            invocation.subject.organization_id,
            candidates,
        )
        .await;
        let attempted_channels = invocation
            .routing
            .attempted_routes
            .iter()
            .map(|attempt| attempt.account_id)
            .collect::<HashSet<_>>();
        let reserved_probes =
            std::mem::take(&mut invocation.routing.circuit_half_open_probe_channels);
        for account_id in reserved_probes {
            if attempted_channels.contains(&account_id) {
                continue;
            }
            if fallback_accounts.contains(&account_id) {
                self.release_half_open_probe(account_id);
            } else if let Some(store) = self.distributed.as_ref() {
                store.release_half_open_probe(account_id).await;
            } else if !self.distributed_required {
                self.release_half_open_probe(account_id);
            } else {
                observe_circuit_breaker_degraded("release_probe", self.config.fail_open);
            }
        }
    }
}

/// True for deterministic 4xx client rejections (except 429 rate limiting,
/// which is a transient upstream-pressure signal and still trips the
/// breaker). 401/403/404-style rejections are configuration errors: the
/// credential or entitlement must be fixed, not the circuit tripped.
fn attempt_is_client_rejection(attempt: &InvocationRouteAttempt) -> bool {
    attempt
        .status_code
        .is_some_and(|code| (400..500).contains(&code) && code != 429)
}

fn final_channel_attempts(attempts: &[InvocationRouteAttempt]) -> Vec<&InvocationRouteAttempt> {
    let mut seen = HashSet::new();
    let mut final_attempts = attempts
        .iter()
        .rev()
        .filter(|attempt| seen.insert(attempt.account_id))
        .collect::<Vec<_>>();
    final_attempts.reverse();
    final_attempts
}

impl Default for CircuitBreakerInterceptor {
    fn default() -> Self {
        Self::new(CircuitBreakerConfig::default())
    }
}

impl InvocationInterceptor for CircuitBreakerInterceptor {
    fn name(&self) -> &str {
        "circuit_breaker"
    }

    fn observe_pipeline_errors(&self) -> bool {
        true
    }

    fn before<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            invocation.routing.circuit_half_open_probe_channels.clear();
            invocation.routing.circuit_local_fallback_accounts.clear();
            invocation.routing.circuit_breaker_finalized = false;
            let Some(plan) = invocation.routing.route_plan.as_mut() else {
                return Ok(());
            };
            let mut reserved_probes = Vec::new();
            let mut fallback_accounts = Vec::new();
            let mut coordination_unavailable = false;
            // Once the store fails for this invocation, do not pay its timeout
            // again for every remaining candidate: a single Redis outage would
            // otherwise multiply the command deadline by the candidate count.
            let mut store_unavailable = false;

            if let Some(store) = self.distributed.as_ref() {
                let mut allowed = Vec::with_capacity(plan.candidates.len());
                let mut permits = HashMap::new();
                for candidate in plan.candidates.drain(..) {
                    let permit = if let Some(permit) = permits.get(&candidate.account_id) {
                        *permit
                    } else {
                        let permit = if store_unavailable {
                            self.coordination_fallback_permit(
                                candidate.account_id,
                                &mut fallback_accounts,
                            )
                        } else {
                            match store.acquire_call_permit(candidate.account_id).await {
                                CircuitCallPermit::CoordinationUnavailable => {
                                    coordination_unavailable = true;
                                    store_unavailable = true;
                                    self.coordination_fallback_permit(
                                        candidate.account_id,
                                        &mut fallback_accounts,
                                    )
                                }
                                other => other,
                            }
                        };
                        permits.insert(candidate.account_id, permit);
                        permit
                    };
                    if permit == CircuitCallPermit::HalfOpenProbe
                        && !reserved_probes.contains(&candidate.account_id)
                    {
                        reserved_probes.push(candidate.account_id);
                    }
                    if permit.is_allowed() {
                        allowed.push(candidate);
                    }
                }
                plan.candidates = allowed;
            } else if self.distributed_required {
                observe_circuit_breaker_degraded("acquire", self.config.fail_open);
                if !self.config.fail_open {
                    let rejected_accounts = plan
                        .candidates
                        .iter()
                        .map(|candidate| candidate.account_id)
                        .collect::<HashSet<_>>()
                        .len();
                    observe_circuit_breaker_rejection(
                        "redis",
                        "coordination_unavailable",
                        rejected_accounts,
                    );
                    plan.candidates.clear();
                }
            } else {
                let original_count = plan.candidates.len();
                let mut permits = HashMap::new();
                plan.candidates.retain(|candidate| {
                    let permit = *permits
                        .entry(candidate.account_id)
                        .or_insert_with(|| self.acquire_call_permit(candidate.account_id));
                    if permit == CircuitCallPermit::HalfOpenProbe
                        && !reserved_probes.contains(&candidate.account_id)
                    {
                        reserved_probes.push(candidate.account_id);
                    }
                    permit.is_allowed()
                });
                let removed = original_count - plan.candidates.len();
                if removed > 0 {
                    tracing::debug!(
                        removed_candidates = removed,
                        remaining = plan.candidates.len(),
                        "circuit breaker filtered route candidates"
                    );
                }
            }

            if plan.candidates.is_empty() {
                let message = if coordination_unavailable {
                    "all route candidates have open circuit breakers \
                     (distributed coordination unavailable; per-node fallback rejected them)"
                } else {
                    "all route candidates have open circuit breakers"
                };
                return Err(InvocationError::new(InvocationErrorKind::Routing, message));
            }

            plan.selected_index = 0;
            invocation.routing.circuit_half_open_probe_channels = reserved_probes;
            invocation.routing.circuit_local_fallback_accounts = fallback_accounts;
            Ok(())
        })
    }

    fn after<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            self.finalize_route_attempts(invocation).await;
            Ok(())
        })
    }

    fn on_error<'a>(
        &'a self,
        invocation: &'a mut Invocation,
        _error: &'a InvocationError,
    ) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            self.finalize_route_attempts(invocation).await;
            Ok(())
        })
    }
}

/// Redis-backed implementation of [`CircuitBreakerStateStore`].
///
/// Uses Redis Lua scripts for atomic state transitions across multiple
/// gateway nodes. Each operation is a single EVAL call to prevent
/// read-modify-write race conditions.
///
/// # Data Model
///
/// Each channel is stored as a Redis HASH with the following fields:
/// - `state`: "closed" | "open" | "half_open"
/// - `consecutive_failures`: count of consecutive failures
/// - `consecutive_successes`: count of consecutive successes
/// - `opened_at`: unix timestamp when circuit opened
/// - `half_open_probes`: count of probe requests in half_open state
///
/// Keys use TTL to automatically clean up rarely-used channel state.
struct RedisCircuitBreakerStore {
    client: redis::Client,
    /// Lazily opened shared connection. Held behind a mutex (instead of a
    /// `OnceCell`) so a connection that the network silently dropped during a
    /// long idle period can be discarded and re-opened on the next attempt.
    connection_manager: tokio::sync::Mutex<Option<redis::aio::ConnectionManager>>,
    /// Unix seconds of the last successful command. A connection idle for
    /// longer than [`REDIS_IDLE_PROBE_AFTER`] is PINGed before it is used, so a
    /// stale socket is detected and replaced instead of failing a user call.
    last_used_at: AtomicU64,
    /// Number of times the connection was (re)opened. Purely diagnostic.
    connection_generation: AtomicU64,
    command_timeout: Duration,
    key_prefix: String,
    config: CircuitBreakerConfig,
}

/// Hard deadline for every coordination command so a hung Redis server degrades
/// to the configured fail_open/fail_closed posture instead of parking dispatch.
const REDIS_COMMAND_TIMEOUT: Duration = Duration::from_secs(2);

/// Idle threshold after which the cached connection is probed with PING before
/// a coordination command. Long idle gaps are normal for AI traffic; NAT /
/// conntrack silently drops idle sockets while redis-rs keeps the handle.
const REDIS_IDLE_PROBE_AFTER: Duration = Duration::from_secs(60);

/// Background keepalive cadence. Keeps the coordination socket warm and turns a
/// broken link into a reconnect *before* a user request arrives.
const REDIS_KEEPALIVE_INTERVAL: Duration = Duration::from_secs(30);

fn unix_now_seconds() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

/// Keeps the coordination socket warm.
///
/// The breaker store is otherwise touched only when AI traffic flows; a
/// production gateway can legitimately sit idle for many hours, and an idle
/// TCP link can be dropped by NAT/conntrack without redis-rs noticing. A PING
/// every [`REDIS_KEEPALIVE_INTERVAL`] both prevents that idle drop and turns a
/// dead link into a reconnect before a user request depends on it.
///
/// The task holds a `Weak` reference, so it exits when the interceptor (the
/// only owner) is dropped; no runtime handle, no leak.
fn start_redis_keepalive(store: std::sync::Weak<RedisCircuitBreakerStore>) {
    let Ok(handle) = tokio::runtime::Handle::try_current() else {
        // Sync contexts (tests, desktop bootstrap without a runtime) simply
        // skip the background keepalive; the per-use probe still protects them.
        return;
    };
    handle.spawn(async move {
        let mut ticker = tokio::time::interval(REDIS_KEEPALIVE_INTERVAL);
        ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        loop {
            ticker.tick().await;
            let Some(store) = store.upgrade() else {
                break;
            };
            store.keepalive().await;
        }
    });
}

impl RedisCircuitBreakerStore {
    fn try_new(url: &str, prefix: &str, config: &CircuitBreakerConfig) -> Result<Self, String> {
        let client = redis::Client::open(url).map_err(|e| format!("redis connect error: {e}"))?;
        Ok(Self {
            client,
            connection_manager: tokio::sync::Mutex::new(None),
            last_used_at: AtomicU64::new(0),
            connection_generation: AtomicU64::new(0),
            command_timeout: REDIS_COMMAND_TIMEOUT,
            key_prefix: format!("{prefix}:circuit_breaker"),
            config: config.clone(),
        })
    }

    async fn connection(&self) -> Option<redis::aio::ConnectionManager> {
        let mut slot = self.connection_manager.lock().await;
        if slot.is_none() {
            let opened = self
                .client
                .get_connection_manager_with_config(
                    redis::aio::ConnectionManagerConfig::new()
                        .set_connection_timeout(Some(Duration::from_secs(2)))
                        .set_response_timeout(Some(self.command_timeout))
                        .set_number_of_retries(2),
                )
                .await
                .ok();
            if opened.is_some() {
                let generation = self.connection_generation.fetch_add(1, Ordering::Relaxed) + 1;
                self.last_used_at
                    .store(unix_now_seconds(), Ordering::Relaxed);
                tracing::info!(
                    generation,
                    key_prefix = %self.key_prefix,
                    "circuit breaker Redis connection opened"
                );
            }
            *slot = opened;
        }
        slot.clone()
    }

    /// Drops the cached connection so the next call re-opens it. Called after a
    /// coordination error: a Redis socket that sat idle for hours can be closed
    /// by the network without redis-rs noticing, and the first AI request after
    /// that idle gap would otherwise fail closed as "all route candidates have
    /// open circuit breakers".
    async fn discard_connection(&self) {
        let had_connection = self.connection_manager.lock().await.take().is_some();
        if had_connection {
            tracing::warn!(
                generation = self.connection_generation.load(Ordering::Relaxed),
                key_prefix = %self.key_prefix,
                "circuit breaker Redis connection discarded after coordination failure"
            );
        }
    }

    fn mark_used(&self) {
        self.last_used_at
            .store(unix_now_seconds(), Ordering::Relaxed);
    }

    fn idle_for(&self) -> Duration {
        let last = self.last_used_at.load(Ordering::Relaxed);
        if last == 0 {
            return Duration::ZERO;
        }
        Duration::from_secs(unix_now_seconds().saturating_sub(last))
    }

    /// PING the cached connection, dropping it on failure. Used before a
    /// coordination command after an idle gap and by the background keepalive.
    async fn probe_connection(&self) -> Result<(), String> {
        let Some(mut conn) = self.connection().await else {
            return Err("redis connection unavailable".to_owned());
        };
        let result = tokio::time::timeout(
            self.command_timeout,
            redis::cmd("PING").query_async::<String>(&mut conn),
        )
        .await;
        match result {
            Ok(Ok(_)) => {
                self.mark_used();
                Ok(())
            }
            Ok(Err(error)) => Err(error.to_string()),
            Err(_) => Err("redis PING timed out".to_owned()),
        }
    }

    /// Background keepalive: probe every [`REDIS_KEEPALIVE_INTERVAL`] so the
    /// socket never sits idle long enough to be silently dropped, and a broken
    /// link is repaired before it can fail a user request.
    async fn keepalive(&self) {
        if let Err(error) = self.probe_connection().await {
            self.observe_coordination_error("keepalive", error);
            self.discard_connection().await;
        }
    }

    /// One coordination attempt. Resolves the permit state or returns a
    /// transport/deadline error so the caller can reconnect and retry.
    async fn acquire_call_permit_once(&self, account_id: i64) -> Result<CircuitCallPermit, String> {
        if self.idle_for() >= REDIS_IDLE_PROBE_AFTER {
            if let Err(error) = self.probe_connection().await {
                return Err(format!("redis idle probe failed: {error}"));
            }
        }
        let Some(mut conn) = self.connection().await else {
            return Err("redis connection unavailable".to_owned());
        };
        let key = self.redis_key(account_id);
        let result = tokio::time::timeout(
            self.command_timeout,
            redis::cmd("EVAL")
                .arg(Self::lua_allow_call())
                .arg(1)
                .arg(&key)
                .arg(self.config.open_duration.as_secs() as i64)
                .arg(self.config.half_open_max_probes as i64)
                .arg(self.key_ttl_seconds() as i64)
                .query_async::<i64>(&mut conn),
        )
        .await;

        let outcome = match result {
            Ok(Ok(1)) => Ok(CircuitCallPermit::Closed),
            Ok(Ok(2)) => Ok(CircuitCallPermit::HalfOpenProbe),
            Ok(Ok(3)) => {
                observe_circuit_breaker_transition(
                    "redis",
                    CircuitState::Open,
                    CircuitState::HalfOpen,
                );
                Ok(CircuitCallPermit::HalfOpenProbe)
            }
            Ok(Ok(-1)) => {
                observe_circuit_breaker_rejection("redis", "open", 1);
                Ok(CircuitCallPermit::Rejected)
            }
            Ok(Ok(-2)) => {
                observe_circuit_breaker_rejection("redis", "probe_limit", 1);
                Ok(CircuitCallPermit::Rejected)
            }
            Ok(Ok(-3)) => {
                observe_circuit_breaker_rejection("redis", "probes_disabled", 1);
                Ok(CircuitCallPermit::Rejected)
            }
            Ok(Ok(_)) => {
                observe_circuit_breaker_rejection("redis", "invalid_state", 1);
                Ok(CircuitCallPermit::Rejected)
            }
            Ok(Err(error)) => Err(error.to_string()),
            Err(_) => Err("redis command timed out".to_owned()),
        };
        if outcome.is_ok() {
            self.mark_used();
        }
        outcome
    }

    fn redis_key(&self, account_id: i64) -> String {
        format!("{}:{account_id}", self.key_prefix)
    }

    /// Key TTL — auto-expire circuit state after 24h of inactivity.
    fn key_ttl_seconds(&self) -> u64 {
        24 * 60 * 60
    }

    /// Lua script for atomic `allow_call` check and state transition.
    ///
    /// Returns 1 for a closed-circuit call, 2 for a reserved half-open probe,
    /// and 0 when the call is rejected.
    fn lua_allow_call() -> &'static str {
        r#"
        local key = KEYS[1]
        local open_duration = tonumber(ARGV[1])
        local max_probes = tonumber(ARGV[2])
        local ttl = tonumber(ARGV[3])
        -- Clock authority is the Redis server (mirrors tenant_inflight): node
        -- clocks drift, and a drifted `now` would stretch or shrink the open
        -- window differently per replica.
        local clock = redis.call('TIME')
        local now = tonumber(clock[1])

        local state = redis.call('HGET', key, 'state') or 'closed'

        if state == 'closed' then
            redis.call('EXPIRE', key, ttl)
            return 1
        end

        if state == 'open' then
            local opened_at = tonumber(redis.call('HGET', key, 'opened_at') or '0')
            -- The window that opened the circuit decides its own cool-down: a
            -- rate-limit open is short, a transport-fault open uses the caller's
            -- window. `open_for` is absent on rows written before this field
            -- existed, so fall back to the configured duration.
            local open_for = tonumber(redis.call('HGET', key, 'open_for') or '0')
            if open_for <= 0 then
                open_for = open_duration
            end
            local elapsed = now - opened_at

            if elapsed >= open_for then
                if max_probes <= 0 then
                    return -3
                end
                redis.call('HSET', key, 'state', 'half_open')
                redis.call('HSET', key, 'half_open_probes', 1)
                redis.call('HSET', key, 'consecutive_successes', 0)
                redis.call('EXPIRE', key, ttl)
                return 3
            end

            return -1
        end

        if state == 'half_open' then
            local probes = tonumber(redis.call('HGET', key, 'half_open_probes') or '0')
            if probes < max_probes then
                redis.call('HSET', key, 'half_open_probes', probes + 1)
                redis.call('EXPIRE', key, ttl)
                return 2
            end
            return -2
        end

        return -4
        "#
    }

    /// Lua script for atomic `record_success` state transition.
    fn lua_record_success() -> &'static str {
        r#"
        local key = KEYS[1]
        local success_threshold = tonumber(ARGV[1])
        local ttl = tonumber(ARGV[2])

        local state = redis.call('HGET', key, 'state') or 'closed'

        if state == 'closed' then
            redis.call('HSET', key, 'consecutive_failures', 0)
            redis.call('HSET', key, 'consecutive_rate_limits', 0)
            local successes = tonumber(redis.call('HGET', key, 'consecutive_successes') or '0')
            redis.call('HSET', key, 'consecutive_successes', successes + 1)
            redis.call('EXPIRE', key, ttl)
            return 'ok'
        end

        if state == 'half_open' then
            local probes = tonumber(redis.call('HGET', key, 'half_open_probes') or '0')
            if probes > 0 then
                redis.call('HSET', key, 'half_open_probes', probes - 1)
            end
            local successes = tonumber(redis.call('HGET', key, 'consecutive_successes') or '0')
            successes = successes + 1
            redis.call('HSET', key, 'consecutive_successes', successes)

            if successes >= success_threshold then
                redis.call('HSET', key, 'state', 'closed')
                redis.call('HSET', key, 'consecutive_failures', 0)
                redis.call('HSET', key, 'consecutive_rate_limits', 0)
                redis.call('HSET', key, 'consecutive_successes', 0)
                redis.call('HSET', key, 'half_open_probes', 0)
                redis.call('EXPIRE', key, ttl)
                return 'closed'
            end

            redis.call('EXPIRE', key, ttl)
            return 'ok'
        end

        return 'ok'
        "#
    }

    /// Lua script for atomic `record_failure` state transition.
    fn lua_record_failure() -> &'static str {
        r#"
        local key = KEYS[1]
        local failure_threshold = tonumber(ARGV[1])
        local ttl = tonumber(ARGV[2])
        local open_duration = tonumber(ARGV[3])
        -- Clock authority is the Redis server (mirrors tenant_inflight).
        local clock = redis.call('TIME')
        local now = tonumber(clock[1])

        local state = redis.call('HGET', key, 'state') or 'closed'

        if state == 'closed' then
            local failures = tonumber(redis.call('HGET', key, 'consecutive_failures') or '0')
            failures = failures + 1
            redis.call('HSET', key, 'consecutive_failures', failures)
            redis.call('HSET', key, 'consecutive_successes', 0)

            if failures >= failure_threshold then
                redis.call('HSET', key, 'state', 'open')
                redis.call('HSET', key, 'opened_at', now)
                redis.call('HSET', key, 'open_for', open_duration)
                redis.call('HSET', key, 'half_open_probes', 0)
                redis.call('EXPIRE', key, ttl)
                return 'opened'
            end

            redis.call('EXPIRE', key, ttl)
            return 'ok'
        end

        if state == 'half_open' then
            redis.call('HSET', key, 'state', 'open')
            redis.call('HSET', key, 'opened_at', now)
            redis.call('HSET', key, 'open_for', open_duration)
            redis.call('HSET', key, 'half_open_probes', 0)
            redis.call('HSET', key, 'consecutive_successes', 0)
            redis.call('EXPIRE', key, ttl)
            return 'reopened'
        end

        if state == 'open' then
            redis.call('HSET', key, 'opened_at', now)
            redis.call('HSET', key, 'open_for', open_duration)
            redis.call('EXPIRE', key, ttl)
            return 'ok'
        end

        return 'ok'
        "#
    }

    /// Lua script for a provider rate-limit rejection (HTTP 429).
    ///
    /// Mirrors the local breaker: its own streak and a short cool-down, so a
    /// saturated account backs off without entering the transport-fault window.
    fn lua_record_rate_limit() -> &'static str {
        r#"
        local key = KEYS[1]
        local rate_limit_threshold = tonumber(ARGV[1])
        local ttl = tonumber(ARGV[2])
        local rate_limit_open_duration = tonumber(ARGV[3])
        local clock = redis.call('TIME')
        local now = tonumber(clock[1])

        local state = redis.call('HGET', key, 'state') or 'closed'

        if state == 'closed' then
            local rate_limits = tonumber(redis.call('HGET', key, 'consecutive_rate_limits') or '0')
            rate_limits = rate_limits + 1
            redis.call('HSET', key, 'consecutive_rate_limits', rate_limits)
            redis.call('HSET', key, 'consecutive_successes', 0)

            if rate_limits >= rate_limit_threshold then
                redis.call('HSET', key, 'state', 'open')
                redis.call('HSET', key, 'opened_at', now)
                redis.call('HSET', key, 'open_for', rate_limit_open_duration)
                redis.call('HSET', key, 'half_open_probes', 0)
                redis.call('EXPIRE', key, ttl)
                return 'opened'
            end

            redis.call('EXPIRE', key, ttl)
            return 'ok'
        end

        if state == 'half_open' then
            redis.call('HSET', key, 'state', 'open')
            redis.call('HSET', key, 'opened_at', now)
            redis.call('HSET', key, 'open_for', rate_limit_open_duration)
            redis.call('HSET', key, 'half_open_probes', 0)
            redis.call('HSET', key, 'consecutive_successes', 0)
            redis.call('EXPIRE', key, ttl)
            return 'reopened'
        end

        if state == 'open' then
            redis.call('HSET', key, 'opened_at', now)
            redis.call('HSET', key, 'open_for', rate_limit_open_duration)
            redis.call('EXPIRE', key, ttl)
            return 'ok'
        end

        return 'ok'
        "#
    }

    fn lua_release_half_open_probe() -> &'static str {
        r#"
        local key = KEYS[1]
        local state = redis.call('HGET', key, 'state') or 'closed'
        if state ~= 'half_open' then return 0 end
        local probes = tonumber(redis.call('HGET', key, 'half_open_probes') or '0')
        if probes <= 0 then return 0 end
        redis.call('HSET', key, 'half_open_probes', probes - 1)
        redis.call('EXPIRE', key, tonumber(ARGV[1]))
        return 1
        "#
    }

    fn lua_reset() -> &'static str {
        r#"
        local key = KEYS[1]
        local state = redis.call('HGET', key, 'state') or 'closed'
        redis.call('DEL', key)
        return state
        "#
    }

    fn observe_coordination_error(&self, operation: &'static str, error: impl std::fmt::Display) {
        observe_circuit_breaker_degraded(operation, self.config.fail_open);
        tracing::warn!(
            operation,
            fail_open = self.config.fail_open,
            error = %error,
            "distributed circuit breaker coordination failed"
        );
    }
}

#[async_trait::async_trait]
impl CircuitBreakerStateStore for RedisCircuitBreakerStore {
    async fn acquire_call_permit(&self, account_id: i64) -> CircuitCallPermit {
        match self.acquire_call_permit_once(account_id).await {
            Ok(permit) => permit,
            Err(error) => {
                self.observe_coordination_error("acquire", error);
                // A connection that went stale while idle surfaces here as
                // `broken pipe`. Drop it and retry once on a fresh socket
                // before applying the fail-open/fail-closed posture; otherwise
                // the first request after an idle gap fails closed as
                // "all route candidates have open circuit breakers".
                self.discard_connection().await;
                match self.acquire_call_permit_once(account_id).await {
                    Ok(permit) => permit,
                    Err(error) => {
                        self.observe_coordination_error("acquire_retry", error);
                        observe_circuit_breaker_rejection("redis", "coordination_unavailable", 1);
                        // Do not decide the policy here: the interceptor knows
                        // whether fail-open applies and can fall back to the
                        // per-node circuit map instead of rejecting every
                        // candidate. Reporting `CoordinationUnavailable` keeps
                        // the outage from masquerading as "circuit open".
                        CircuitCallPermit::CoordinationUnavailable
                    }
                }
            }
        }
    }

    async fn release_half_open_probe(&self, account_id: i64) {
        let Some(mut conn) = self.connection().await else {
            self.observe_coordination_error("release_probe", "redis connection unavailable");
            return;
        };
        let result = tokio::time::timeout(
            self.command_timeout,
            redis::cmd("EVAL")
                .arg(Self::lua_release_half_open_probe())
                .arg(1)
                .arg(self.redis_key(account_id))
                .arg(self.key_ttl_seconds() as i64)
                .query_async::<i64>(&mut conn),
        )
        .await;
        match result {
            Ok(Ok(_)) => {}
            Ok(Err(error)) => self.observe_coordination_error("release_probe", error),
            Err(_) => self.observe_coordination_error("release_probe", "redis command timed out"),
        }
    }

    async fn record_success(&self, account_id: i64) {
        let Some(mut conn) = self.connection().await else {
            self.observe_coordination_error("record_success", "redis connection unavailable");
            return;
        };
        let key = self.redis_key(account_id);

        let result = tokio::time::timeout(
            self.command_timeout,
            redis::cmd("EVAL")
                .arg(Self::lua_record_success())
                .arg(1)
                .arg(&key)
                .arg(self.config.success_threshold as i64)
                .arg(self.key_ttl_seconds() as i64)
                .query_async::<String>(&mut conn),
        )
        .await;
        match result {
            Ok(Ok(result)) if result == "closed" => observe_circuit_breaker_transition(
                "redis",
                CircuitState::HalfOpen,
                CircuitState::Closed,
            ),
            Ok(Ok(_)) => {}
            Ok(Err(error)) => self.observe_coordination_error("record_success", error),
            Err(_) => self.observe_coordination_error("record_success", "redis command timed out"),
        }
    }

    async fn record_failure(&self, account_id: i64, failure_threshold: u32) {
        let Some(mut conn) = self.connection().await else {
            self.observe_coordination_error("record_failure", "redis connection unavailable");
            return;
        };
        let key = self.redis_key(account_id);

        let result = tokio::time::timeout(
            self.command_timeout,
            redis::cmd("EVAL")
                .arg(Self::lua_record_failure())
                .arg(1)
                .arg(&key)
                .arg(failure_threshold.max(1) as i64)
                .arg(self.key_ttl_seconds() as i64)
                .arg(self.config.open_duration.as_secs() as i64)
                .query_async::<String>(&mut conn),
        )
        .await;

        match result {
            Ok(Ok(state)) if state == "opened" => observe_circuit_breaker_transition(
                "redis",
                CircuitState::Closed,
                CircuitState::Open,
            ),
            Ok(Ok(state)) if state == "reopened" => {
                observe_circuit_breaker_transition(
                    "redis",
                    CircuitState::HalfOpen,
                    CircuitState::Open,
                );
                tracing::warn!(
                    account_id,
                    "circuit breaker re-opened from half-open (distributed)"
                );
            }
            Ok(Ok(_)) => {}
            Ok(Err(error)) => self.observe_coordination_error("record_failure", error),
            Err(_) => self.observe_coordination_error("record_failure", "redis command timed out"),
        }
    }

    async fn get_state(&self, account_id: i64) -> CircuitState {
        let Some(mut conn) = self.connection().await else {
            self.observe_coordination_error("get_state", "redis connection unavailable");
            return if self.config.fail_open {
                CircuitState::Closed
            } else {
                CircuitState::Open
            };
        };
        let key = self.redis_key(account_id);
        let state = tokio::time::timeout(
            self.command_timeout,
            redis::cmd("HGET")
                .arg(&key)
                .arg("state")
                .query_async::<Option<String>>(&mut conn),
        )
        .await;
        match state {
            Ok(Ok(state)) => CircuitState::from_str(state.as_deref().unwrap_or("closed")),
            Ok(Err(error)) => {
                self.observe_coordination_error("get_state", error);
                if self.config.fail_open {
                    CircuitState::Closed
                } else {
                    CircuitState::Open
                }
            }
            Err(_) => {
                self.observe_coordination_error("get_state", "redis command timed out");
                if self.config.fail_open {
                    CircuitState::Closed
                } else {
                    CircuitState::Open
                }
            }
        }
    }

    async fn record_rate_limit(&self, account_id: i64, _failure_threshold: u32) {
        // Rate-limit streak uses its own threshold/cool-down (see trait docs);
        // the fault failure threshold does not apply here.
        let Some(mut conn) = self.connection().await else {
            self.observe_coordination_error("record_rate_limit", "redis connection unavailable");
            return;
        };
        let key = self.redis_key(account_id);

        let result = tokio::time::timeout(
            self.command_timeout,
            redis::cmd("EVAL")
                .arg(Self::lua_record_rate_limit())
                .arg(1)
                .arg(&key)
                .arg(RATE_LIMIT_FAILURE_THRESHOLD as i64)
                .arg(self.key_ttl_seconds() as i64)
                .arg(RATE_LIMIT_OPEN_DURATION.as_secs() as i64)
                .query_async::<String>(&mut conn),
        )
        .await;

        match result {
            Ok(Ok(state)) if state == "opened" => observe_circuit_breaker_transition(
                "redis",
                CircuitState::Closed,
                CircuitState::Open,
            ),
            Ok(Ok(state)) if state == "reopened" => {
                observe_circuit_breaker_transition(
                    "redis",
                    CircuitState::HalfOpen,
                    CircuitState::Open,
                );
                tracing::warn!(
                    account_id,
                    "circuit breaker re-opened from half-open after a rate limit (distributed)"
                );
            }
            Ok(Ok(_)) => {}
            Ok(Err(error)) => self.observe_coordination_error("record_rate_limit", error),
            Err(_) => {
                self.observe_coordination_error("record_rate_limit", "redis command timed out")
            }
        }
    }

    async fn reset(&self, account_id: i64) {
        let Some(mut conn) = self.connection().await else {
            self.observe_coordination_error("reset", "redis connection unavailable");
            return;
        };
        let key = self.redis_key(account_id);
        let result = tokio::time::timeout(
            self.command_timeout,
            redis::cmd("EVAL")
                .arg(Self::lua_reset())
                .arg(1)
                .arg(&key)
                .query_async::<String>(&mut conn),
        )
        .await;
        match result {
            Ok(Ok(previous)) => observe_circuit_breaker_transition(
                "redis",
                CircuitState::from_str(&previous),
                CircuitState::Closed,
            ),
            Ok(Err(error)) => self.observe_coordination_error("reset", error),
            Err(_) => self.observe_coordination_error("reset", "redis command timed out"),
        }
    }

    fn is_distributed_ha(&self) -> bool {
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_circuit_state_machine_closed_to_open() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 3,
            open_duration: Duration::from_secs(30),
            half_open_max_probes: 2,
            success_threshold: 2,
            fail_open: true,
        });

        assert_eq!(cb.get_state(1), CircuitState::Closed);

        cb.record_failure(1, 3);
        cb.record_failure(1, 3);
        assert_eq!(cb.get_state(1), CircuitState::Closed);

        cb.record_failure(1, 3);
        assert_eq!(cb.get_state(1), CircuitState::Open);
    }

    #[test]
    fn rate_limits_open_a_short_cooldown_on_their_own_streak() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 5,
            open_duration: Duration::from_secs(3600),
            half_open_max_probes: 2,
            success_threshold: 2,
            fail_open: true,
        });

        // Two rate limits stay below the rate-limit streak and, crucially, do
        // not consume the transport-fault budget either.
        cb.record_rate_limit(1);
        cb.record_rate_limit(1);
        assert_eq!(cb.get_state(1), CircuitState::Closed);
        assert!(cb.allow_call(1));

        cb.record_rate_limit(1);
        assert_eq!(cb.get_state(1), CircuitState::Open);
        assert!(!cb.allow_call(1));

        let circuits = cb.circuits.lock().expect("circuits");
        let entry = circuits.get(&1).expect("entry");
        assert_eq!(
            RATE_LIMIT_OPEN_DURATION, entry.open_for,
            "a rate-limited account cools down for the short window, not the fault window"
        );
    }

    #[test]
    fn transport_faults_keep_the_configured_fault_window() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 3,
            open_duration: Duration::from_secs(3600),
            half_open_max_probes: 2,
            success_threshold: 2,
            fail_open: true,
        });

        cb.record_failure(1, 3);
        cb.record_failure(1, 3);
        assert_eq!(cb.get_state(1), CircuitState::Closed);
        cb.record_failure(1, 3);
        assert_eq!(cb.get_state(1), CircuitState::Open);

        let circuits = cb.circuits.lock().expect("circuits");
        let entry = circuits.get(&1).expect("entry");
        assert_eq!(Duration::from_secs(3600), entry.open_for);
    }

    #[test]
    fn a_success_resets_the_rate_limit_streak() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 5,
            open_duration: Duration::from_secs(30),
            half_open_max_probes: 2,
            success_threshold: 2,
            fail_open: true,
        });

        cb.record_rate_limit(1);
        cb.record_rate_limit(1);
        cb.record_success(1);
        cb.record_rate_limit(1);
        cb.record_rate_limit(1);

        assert_eq!(
            cb.get_state(1),
            CircuitState::Closed,
            "a success restarts the rate-limit streak"
        );
    }

    /// The distributed scripts must keep the same two-window contract as the
    /// local breaker: a per-open `open_for` (so a rate-limit open cools down for
    /// the short window) and a dedicated `consecutive_rate_limits` streak.
    /// True behavior needs a Redis instance, so this pins the contract text.
    #[test]
    fn redis_scripts_keep_the_rate_limit_contract() {
        let acquire = RedisCircuitBreakerStore::lua_allow_call();
        assert!(
            acquire.contains("'open_for'"),
            "acquire must honour open_for"
        );
        assert!(acquire.contains("open_for = open_duration"));

        let failure = RedisCircuitBreakerStore::lua_record_failure();
        assert!(failure.contains("HSET', key, 'open_for', open_duration"));

        let rate_limit = RedisCircuitBreakerStore::lua_record_rate_limit();
        assert!(rate_limit.contains("consecutive_rate_limits"));
        assert!(rate_limit.contains("rate_limit_open_duration"));

        let success = RedisCircuitBreakerStore::lua_record_success();
        assert!(
            success.contains("'consecutive_rate_limits', 0"),
            "a success must restart the rate-limit streak"
        );
    }

    /// The distributed breaker must keep the same two-window contract as the
    /// local one: three rate limits open a short window, a success restarts the
    /// streak, and the window length is stored with the open row.
    ///
    /// Runs only against a disposable Redis (`SDKWORK_TEST_REDIS_URL`).
    #[tokio::test]
    async fn redis_rate_limits_open_a_short_window_and_a_success_restarts_the_streak() {
        let Ok(url) = std::env::var("SDKWORK_TEST_REDIS_URL") else {
            eprintln!("skipping: SDKWORK_TEST_REDIS_URL is not set");
            return;
        };
        let config = CircuitBreakerConfig::default();
        let prefix = format!("cr-cb-rate-limit-{}", std::process::id());
        let store = RedisCircuitBreakerStore::try_new(&url, &prefix, &config).expect("redis store");
        let account = 9_001;

        store.reset(account).await;
        store.record_rate_limit(account, 5).await;
        store.record_rate_limit(account, 5).await;
        assert_eq!(
            CircuitState::Closed,
            store.get_state(account).await,
            "two rate limits are still below the rate-limit streak"
        );

        store.record_rate_limit(account, 5).await;
        assert_eq!(
            CircuitState::Open,
            store.get_state(account).await,
            "the third rate limit opens the circuit"
        );
        assert_eq!(
            CircuitCallPermit::Rejected,
            store.acquire_call_permit(account).await,
            "an open circuit rejects traffic"
        );

        // The open row records the short rate-limit window, not the fault one.
        let key = store.redis_key(account);
        let open_for: Option<i64> = {
            let mut conn = store.connection().await.expect("redis connection");
            redis::cmd("HGET")
                .arg(&key)
                .arg("open_for")
                .query_async(&mut conn)
                .await
                .expect("hget open_for")
        };
        assert_eq!(
            Some(RATE_LIMIT_OPEN_DURATION.as_secs() as i64),
            open_for,
            "a rate-limited account must cool down for the short window"
        );

        store.reset(account).await;
        store.record_rate_limit(account, 5).await;
        store.record_rate_limit(account, 5).await;
        store.record_success(account).await;
        store.record_rate_limit(account, 5).await;
        store.record_rate_limit(account, 5).await;
        assert_eq!(
            CircuitState::Closed,
            store.get_state(account).await,
            "a success restarts the distributed rate-limit streak"
        );

        store.reset(account).await;
    }

    #[test]
    fn test_circuit_open_blocks_calls() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 2,
            open_duration: Duration::from_secs(3600),
            half_open_max_probes: 2,
            success_threshold: 2,
            fail_open: true,
        });

        cb.record_failure(1, 2);
        cb.record_failure(1, 2);
        assert_eq!(cb.get_state(1), CircuitState::Open);
        assert!(!cb.allow_call(1));
    }

    struct CapturingHealthRecorder {
        outcomes: Mutex<Vec<crate::ports::UpstreamHealthOutcome>>,
    }

    impl crate::ports::UpstreamHealthRecorder for CapturingHealthRecorder {
        fn record_outcome<'a>(
            &'a self,
            outcome: crate::ports::UpstreamHealthOutcome,
        ) -> crate::ports::UpstreamHealthRecordFuture<'a> {
            Box::pin(async move {
                self.outcomes
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner())
                    .push(outcome);
                Ok(())
            })
        }
    }

    #[tokio::test]
    async fn final_attempts_persist_health_outcomes_and_skip_client_rejections() {
        let recorder = Arc::new(CapturingHealthRecorder {
            outcomes: Mutex::new(Vec::new()),
        });
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig::default())
            .with_health_recorder(recorder.clone());

        cb.record_final_route_attempts(
            &[
                route_attempt(3001, true),
                route_attempt(3002, false),
                InvocationRouteAttempt {
                    supplier_code: "provider-3003".to_owned(),
                    account_id: 3003,
                    candidate_index: 0,
                    status_code: Some(401),
                    success: false,
                    retryable: false,
                    error_code: Some("provider_status".to_owned()),
                    error_message: Some("Authentication Fails".to_owned()),
                    latency_ms: Some(9),
                    circuit_failure_threshold: Some(7),
                },
            ],
            &[],
            100001,
            200001,
            &[],
        )
        .await;

        let outcomes = recorder
            .outcomes
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone();
        // Success + transport failure persist; the 401 client rejection is neutral.
        assert_eq!(2, outcomes.len());
        assert!(outcomes[0].success);
        assert_eq!(3001, outcomes[0].account_id);
        assert!(!outcomes[1].success);
        assert_eq!(3002, outcomes[1].account_id);
        assert_eq!(100001, outcomes[1].tenant_id);
        assert_eq!(200001, outcomes[1].organization_id);
        // No per-account policy on the attempts -> interceptor default (5).
        assert_eq!(5, outcomes[1].failure_threshold);
    }

    #[test]
    fn per_account_failure_threshold_overrides_the_interceptor_default() {
        // Global default is lenient (5); account 9 carries a strict policy (2)
        // and account 10 a lenient one (9) from its circuit_breaker_policy.
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 5,
            open_duration: Duration::from_secs(3600),
            half_open_max_probes: 1,
            success_threshold: 1,
            fail_open: true,
        });

        cb.record_failure(9, 2);
        assert_eq!(cb.get_state(9), CircuitState::Closed);
        cb.record_failure(9, 2);
        assert_eq!(cb.get_state(9), CircuitState::Open);

        for _ in 0..5 {
            cb.record_failure(10, 9);
        }
        assert_eq!(cb.get_state(10), CircuitState::Closed);
    }

    #[test]
    fn test_circuit_half_open_probe_limit() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 2,
            open_duration: Duration::from_millis(10),
            half_open_max_probes: 2,
            success_threshold: 2,
            fail_open: true,
        });

        cb.record_failure(1, 2);
        cb.record_failure(1, 2);
        assert_eq!(cb.get_state(1), CircuitState::Open);

        std::thread::sleep(Duration::from_millis(20));

        assert!(cb.allow_call(1));
        assert_eq!(cb.get_state(1), CircuitState::HalfOpen);
        assert!(cb.allow_call(1));
        assert!(!cb.allow_call(1));
    }

    #[test]
    fn test_circuit_half_open_to_closed() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 2,
            open_duration: Duration::from_millis(10),
            half_open_max_probes: 3,
            success_threshold: 2,
            fail_open: true,
        });

        cb.record_failure(1, 2);
        cb.record_failure(1, 2);
        assert_eq!(cb.get_state(1), CircuitState::Open);

        std::thread::sleep(Duration::from_millis(20));
        assert!(cb.allow_call(1));

        cb.record_success(1);
        assert!(cb.allow_call(1));
        cb.record_success(1);
        assert_eq!(cb.get_state(1), CircuitState::Closed);
    }

    #[test]
    fn unused_half_open_probe_can_be_released() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 1,
            open_duration: Duration::from_millis(1),
            half_open_max_probes: 1,
            success_threshold: 2,
            fail_open: false,
        });
        cb.record_failure(1, 1);
        std::thread::sleep(Duration::from_millis(5));

        assert_eq!(CircuitCallPermit::HalfOpenProbe, cb.acquire_call_permit(1));
        assert_eq!(CircuitCallPermit::Rejected, cb.acquire_call_permit(1));

        cb.release_half_open_probe(1);
        assert_eq!(CircuitCallPermit::HalfOpenProbe, cb.acquire_call_permit(1));
    }

    #[tokio::test]
    async fn client_rejection_attempts_do_not_trip_the_breaker() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 1,
            open_duration: Duration::from_millis(10_000),
            half_open_max_probes: 1,
            success_threshold: 1,
            fail_open: true,
        });

        // Simulate final route attempts: an upstream 401 (invalid credential)
        // must be neutral for the breaker — repeated 401s must not open it.
        for _ in 0..5 {
            cb.record_final_route_attempts(
                &[InvocationRouteAttempt {
                    supplier_code: "deepseek".to_owned(),
                    account_id: 42,
                    candidate_index: 0,
                    status_code: Some(401),
                    success: false,
                    retryable: false,
                    error_code: Some("provider_status".to_owned()),
                    error_message: Some("Authentication Fails".to_owned()),
                    latency_ms: Some(70),
                    circuit_failure_threshold: None,
                }],
                &[],
                0,
                0,
                &[],
            )
            .await;
        }

        assert_eq!(CircuitState::Closed, cb.get_state(42));
        assert!(cb.allow_call(42));

        // 429 (rate limiting) remains a transient upstream signal and trips.
        for _ in 0..3 {
            cb.record_final_route_attempts(
                &[InvocationRouteAttempt {
                    supplier_code: "deepseek".to_owned(),
                    account_id: 43,
                    candidate_index: 0,
                    status_code: Some(429),
                    success: false,
                    retryable: true,
                    error_code: Some("provider_status".to_owned()),
                    error_message: Some("rate limited".to_owned()),
                    latency_ms: Some(30),
                    circuit_failure_threshold: None,
                }],
                &[],
                0,
                0,
                &[],
            )
            .await;
        }
        assert_eq!(CircuitState::Open, cb.get_state(43));
    }

    #[test]
    fn test_circuit_half_open_failure_reopens() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 2,
            open_duration: Duration::from_millis(10),
            half_open_max_probes: 3,
            success_threshold: 2,
            fail_open: true,
        });

        cb.record_failure(1, 2);
        cb.record_failure(1, 2);

        std::thread::sleep(Duration::from_millis(20));
        assert!(cb.allow_call(1));
        assert_eq!(cb.get_state(1), CircuitState::HalfOpen);

        cb.record_failure(1, 2);
        assert_eq!(cb.get_state(1), CircuitState::Open);
    }

    #[test]
    fn test_circuit_reset() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 2,
            open_duration: Duration::from_secs(3600),
            half_open_max_probes: 2,
            success_threshold: 2,
            fail_open: true,
        });

        cb.record_failure(1, 2);
        cb.record_failure(1, 2);
        assert_eq!(cb.get_state(1), CircuitState::Open);

        cb.reset(1);
        assert_eq!(cb.get_state(1), CircuitState::Closed);
        assert!(cb.allow_call(1));
    }

    #[test]
    fn test_stats_tracking() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig::default());

        for _ in 0..5 {
            cb.record_success(1);
        }
        for _ in 0..3 {
            cb.record_failure(1, 5);
        }

        let stats = cb.get_stats(1).unwrap();
        assert_eq!(stats.total_successes, 5);
        assert_eq!(stats.total_failures, 3);
        assert!(stats.last_state_change.is_some());
    }

    #[test]
    fn test_multiple_channels_isolated() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 2,
            open_duration: Duration::from_secs(3600),
            half_open_max_probes: 2,
            success_threshold: 2,
            fail_open: true,
        });

        cb.record_failure(1, 2);
        cb.record_failure(1, 2);
        assert_eq!(cb.get_state(1), CircuitState::Open);

        assert_eq!(cb.get_state(2), CircuitState::Closed);
        assert!(cb.allow_call(2));
    }

    #[tokio::test]
    async fn records_failed_primary_when_fallback_channel_succeeds() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 1,
            open_duration: Duration::from_secs(30),
            half_open_max_probes: 2,
            success_threshold: 1,
            fail_open: false,
        });
        assert!(cb.allow_call(3001));
        assert!(cb.allow_call(3002));

        cb.record_final_route_attempts(
            &[route_attempt(3001, false), route_attempt(3002, true)],
            &[],
            0,
            0,
            &[],
        )
        .await;

        assert_eq!(CircuitState::Open, cb.get_state(3001));
        assert_eq!(CircuitState::Closed, cb.get_state(3002));
        assert_eq!(1, cb.get_stats(3001).unwrap().total_failures);
        assert_eq!(1, cb.get_stats(3002).unwrap().total_successes);
    }

    #[tokio::test]
    async fn records_only_final_outcome_for_same_channel_retry_sequence() {
        let cb = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            failure_threshold: 1,
            open_duration: Duration::from_secs(30),
            half_open_max_probes: 2,
            success_threshold: 1,
            fail_open: false,
        });
        assert!(cb.allow_call(3001));

        cb.record_final_route_attempts(
            &[route_attempt(3001, false), route_attempt(3001, true)],
            &[],
            0,
            0,
            &[],
        )
        .await;

        assert_eq!(CircuitState::Closed, cb.get_state(3001));
        let stats = cb.get_stats(3001).unwrap();
        assert_eq!(0, stats.total_failures);
        assert_eq!(1, stats.total_successes);
    }

    #[test]
    fn distributed_half_open_transition_reserves_first_probe() {
        let script = RedisCircuitBreakerStore::lua_allow_call();
        let success = RedisCircuitBreakerStore::lua_record_success();
        let release = RedisCircuitBreakerStore::lua_release_half_open_probe();

        assert!(script.contains("redis.call('HSET', key, 'half_open_probes', 1)"));
        assert!(script.contains("if max_probes <= 0 then"));
        assert!(script.contains("return 3"));
        assert!(script.contains("return -4"));
        assert!(success.contains("'half_open_probes', probes - 1"));
        assert!(success.contains("return 'closed'"));
        assert!(RedisCircuitBreakerStore::lua_record_failure().contains("return 'opened'"));
        assert!(release.contains("state ~= 'half_open'"));
        assert!(release.contains("'half_open_probes', probes - 1"));
    }

    #[test]
    fn test_circuit_state_conversions() {
        assert_eq!(CircuitState::Closed.as_str(), "closed");
        assert_eq!(CircuitState::Open.as_str(), "open");
        assert_eq!(CircuitState::HalfOpen.as_str(), "half_open");

        assert_eq!(CircuitState::from_str("closed"), CircuitState::Closed);
        assert_eq!(CircuitState::from_str("open"), CircuitState::Open);
        assert_eq!(CircuitState::from_str("half_open"), CircuitState::HalfOpen);
        assert_eq!(CircuitState::from_str("unknown"), CircuitState::Closed);
    }

    #[test]
    fn coordination_failure_falls_back_to_the_per_node_circuit() {
        // Redis coordination unavailable must not mean "reject every
        // candidate": the local circuit decides, so a removed Redis link
        // cannot take the whole routing pool down.
        let breaker = CircuitBreakerInterceptor::new(CircuitBreakerConfig::default());
        assert_eq!(
            CircuitCallPermit::Closed,
            breaker.permit_when_coordination_unavailable(7)
        );
        for _ in 0..5 {
            breaker.record_failure(7, 5);
        }
        assert_eq!(
            CircuitCallPermit::Rejected,
            breaker.permit_when_coordination_unavailable(7)
        );
    }

    #[test]
    fn fail_open_coordination_failure_keeps_calls_allowed() {
        let breaker = CircuitBreakerInterceptor::new(CircuitBreakerConfig {
            fail_open: true,
            ..CircuitBreakerConfig::default()
        });
        for _ in 0..5 {
            breaker.record_failure(7, 5);
        }
        assert_eq!(
            CircuitCallPermit::Closed,
            breaker.permit_when_coordination_unavailable(7)
        );
    }

    /// Regression for the production incident: the cached Redis socket was
    /// killed while the breaker still held its handle, and the first AI request
    /// afterwards failed every candidate closed. The store must discard the
    /// dead handle, reconnect, and retry instead of returning
    /// `CoordinationUnavailable`.
    ///
    /// Runs only when `SDKWORK_TEST_REDIS_URL` points at a disposable Redis
    /// instance (the key namespace is `regression:circuit_breaker`).
    #[tokio::test]
    async fn redis_store_reconnects_when_the_cached_connection_is_killed() {
        let Ok(url) = std::env::var("SDKWORK_TEST_REDIS_URL") else {
            eprintln!("skipping: SDKWORK_TEST_REDIS_URL is not set");
            return;
        };
        let store =
            RedisCircuitBreakerStore::try_new(&url, "regression", &CircuitBreakerConfig::default())
                .expect("create breaker store");
        // Prime the lazily opened connection.
        assert_eq!(
            CircuitCallPermit::Closed,
            store.acquire_call_permit(1).await
        );

        let client = redis::Client::open(url.as_str()).expect("open admin client");
        let mut admin = client
            .get_multiplexed_async_connection()
            .await
            .expect("admin connection");
        let mut cached = store.connection().await.expect("cached connection");
        let connection_id: i64 = redis::cmd("CLIENT")
            .arg("ID")
            .query_async(&mut cached)
            .await
            .expect("read client id");
        drop(cached);
        let killed: i64 = redis::cmd("CLIENT")
            .arg("KILL")
            .arg("ID")
            .arg(connection_id)
            .query_async(&mut admin)
            .await
            .expect("kill cached connection");
        assert_eq!(1, killed, "cached connection must have been killed");

        assert_eq!(
            CircuitCallPermit::Closed,
            store.acquire_call_permit(1).await,
            "a killed connection must be replaced, not reported as coordination unavailable"
        );

        let key = store.redis_key(1);
        let _: i64 = redis::cmd("DEL")
            .arg(key)
            .query_async(&mut admin)
            .await
            .unwrap_or(0);
    }

    fn route_attempt(account_id: i64, success: bool) -> InvocationRouteAttempt {
        InvocationRouteAttempt {
            supplier_code: format!("provider-{account_id}"),
            account_id,
            candidate_index: 0,
            status_code: success.then_some(200),
            success,
            retryable: !success,
            error_code: (!success).then(|| "provider_unavailable".to_owned()),
            error_message: (!success).then(|| "provider unavailable".to_owned()),
            latency_ms: Some(1),
            circuit_failure_threshold: None,
        }
    }
}
