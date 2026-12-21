//! Process-local snapshot cache for the admin dashboard and analytics read models.
//!
//! `/admin/dashboard` composes two heavyweight read models:
//!
//! * the overview store runs six aggregates over the 90-day `billable_usage`
//!   union (each one a charge-ledger scan joined to the rating decision, the
//!   usage measurement and the request trace);
//! * the analytics store runs seven statements inside one repeatable-read
//!   transaction over the same usage window.
//!
//! Both are pure read models over slowly moving usage data, but the page
//! requests them on every mount. A single admin reloading the page pays the full
//! cold cost each time, and a room full of admins reloading after a deploy pays
//! it concurrently, which is exactly the workload that exhausts a connection
//! pool and turns a slow page into a failing one.
//!
//! This layer puts one in-process snapshot cache in front of each store:
//!
//! * **fresh hits** are a clone from memory (`fresh_ttl`, default 15s);
//! * **stale hits** are served immediately while exactly one background refresh
//!   runs (`stale_ttl`, default 60s after freshness), so a TTL boundary never
//!   becomes a latency spike for the request that observes it;
//! * **hot scopes** are refreshed in the background every `refresh_interval`
//!   while the scope was requested inside `hot_window` after the last request,
//!   so a human revisiting the page after a few minutes still gets a memory hit
//!   instead of falling through the stale-window expiry into a blocking load;
//! * **cold reads** of one key are coalesced behind a striped async gate, so a
//!   thundering herd produces one origin load and every waiter re-reads the
//!   winner's snapshot;
//! * a **failed refresh** keeps serving the last good snapshot inside the stale
//!   window, so a transient database problem does not blank the dashboard.
//!
//! Cache keys are tenant + organization scoped (plus the analytics window), never
//! operator scoped: the content is tenant data, and including the operator would
//! multiply the same snapshot per admin. Entries are bounded; expired entries are
//! dropped before the least-recently-stored one when the map is full, so hostile
//! scope churn cannot grow memory without limit.
//!
//! A defaulted analytics window is keyed by its range, not by the moving
//! timestamps: the loader recomputes the window on every refresh, so a wall
//! that polls once a minute keeps hitting one snapshot instead of paying a cold
//! load for every freshly computed `now()`.
//!
//! Configuration comes from the environment so an operator can trade freshness
//! for database load without a rebuild:
//!
//! * `SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_TTL_SECONDS` (default `15`),
//! * `SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_STALE_SECONDS` (default `60`),
//! * `SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_MAX_ENTRIES` (default `2048`).
//! * `SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_HOT_SECONDS` (default `600`),
//! * `SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_REFRESH_SECONDS` (default `60`),
//! * `SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_HOT_MAX_REFRESHES` (default `16`).
//!
//! Setting both TTLs to `0` disables caching entirely while still coalescing
//! concurrent cold reads, which is the escape hatch for a deployment that must
//! observe writes immediately.

use std::collections::hash_map::DefaultHasher;
use std::future::Future;
use std::hash::{Hash, Hasher};
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use dashmap::DashMap;
use tokio::sync::Mutex as AsyncMutex;
use tokio::sync::MutexGuard as AsyncMutexGuard;

use crate::domain::DomainResult;
use crate::ports::{
    AdminAnalyticsQuery, AdminAnalyticsReadFuture, AdminAnalyticsReadStore, AdminAnalyticsSnapshot,
    AdminAnalyticsSubject, AdminAnalyticsTimeRange, AdminDashboardQuery, AdminDashboardReadFuture,
    AdminDashboardReadStore, AdminDashboardSnapshot, AdminDashboardSubject,
};

/// Environment variable for the fresh-hit window, in seconds.
pub const ADMIN_READ_CACHE_TTL_ENV: &str = "SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_TTL_SECONDS";
/// Environment variable for the serve-stale window after freshness, in seconds.
pub const ADMIN_READ_CACHE_STALE_ENV: &str = "SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_STALE_SECONDS";
/// Environment variable for the upper bound on cached scopes.
pub const ADMIN_READ_CACHE_MAX_ENTRIES_ENV: &str =
    "SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_MAX_ENTRIES";
/// Environment variable for how long a requested scope stays hot, in seconds.
pub const ADMIN_READ_CACHE_HOT_ENV: &str = "SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_HOT_SECONDS";
/// Environment variable for the hot-scope background refresh interval, in seconds.
pub const ADMIN_READ_CACHE_REFRESH_ENV: &str =
    "SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_REFRESH_SECONDS";
/// Environment variable for the upper bound on hot scopes refreshed per tick.
pub const ADMIN_READ_CACHE_HOT_MAX_REFRESHES_ENV: &str =
    "SDKWORK_CLOUDROUTER_ADMIN_READ_CACHE_HOT_MAX_REFRESHES";

/// Number of striped coalescing gates.
///
/// Gates only serialize the origin load of one key, so a stripe collision costs
/// a short wait, never a wrong result. 64 stripes keep two distinct tenants from
/// colliding in practice without a growable gate map to clean up.
const COALESCING_GATE_STRIPES: usize = 64;

/// Snapshot cache policy.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AdminReadModelCacheConfig {
    /// How long a stored snapshot is served without contacting the origin.
    pub fresh_ttl: Duration,
    /// How long a snapshot may still be served stale while one refresh runs.
    pub stale_ttl: Duration,
    /// Upper bound on stored scopes.
    pub max_entries: usize,
    /// How long a scope keeps its background refresh after the last request.
    pub hot_window: Duration,
    /// How often a hot scope is refreshed in the background.
    pub refresh_interval: Duration,
    /// Upper bound on hot scopes refreshed in one maintenance tick. This keeps
    /// a busy multi-tenant deployment from turning the background refresher
    /// into an unbounded origin-load amplifier.
    pub max_hot_refreshes: usize,
}

impl Default for AdminReadModelCacheConfig {
    fn default() -> Self {
        Self {
            fresh_ttl: Duration::from_secs(15),
            stale_ttl: Duration::from_secs(60),
            max_entries: 2048,
            hot_window: Duration::from_secs(600),
            refresh_interval: Duration::from_secs(60),
            max_hot_refreshes: 16,
        }
    }
}

impl AdminReadModelCacheConfig {
    /// Reads the cache policy from the environment, falling back to the defaults
    /// for every variable that is absent or malformed.
    #[must_use]
    pub fn from_env() -> Self {
        let defaults = Self::default();
        Self {
            fresh_ttl: read_seconds_env(ADMIN_READ_CACHE_TTL_ENV).unwrap_or(defaults.fresh_ttl),
            stale_ttl: read_seconds_env(ADMIN_READ_CACHE_STALE_ENV).unwrap_or(defaults.stale_ttl),
            max_entries: read_usize_env(ADMIN_READ_CACHE_MAX_ENTRIES_ENV)
                .filter(|value| (16..=65_536).contains(value))
                .unwrap_or(defaults.max_entries),
            hot_window: read_seconds_env(ADMIN_READ_CACHE_HOT_ENV).unwrap_or(defaults.hot_window),
            refresh_interval: read_seconds_env(ADMIN_READ_CACHE_REFRESH_ENV)
                .unwrap_or(defaults.refresh_interval),
            max_hot_refreshes: read_usize_env(ADMIN_READ_CACHE_HOT_MAX_REFRESHES_ENV)
                .filter(|value| *value <= 4_096)
                .unwrap_or(defaults.max_hot_refreshes),
        }
    }

    fn caching_enabled(&self) -> bool {
        !self.fresh_ttl.is_zero() || !self.stale_ttl.is_zero()
    }

    fn stale_window(&self) -> Duration {
        self.fresh_ttl.saturating_add(self.stale_ttl)
    }

    fn background_refresh_enabled(&self) -> bool {
        self.caching_enabled()
            && !self.hot_window.is_zero()
            && !self.refresh_interval.is_zero()
            && self.max_hot_refreshes > 0
    }
}

/// Resolves the cache policy from the environment. The router assembly calls
/// this once per process so every dashboard request shares one policy.
#[must_use]
pub fn admin_read_model_cache_config_from_env() -> AdminReadModelCacheConfig {
    AdminReadModelCacheConfig::from_env()
}

fn read_seconds_env(name: &str) -> Option<Duration> {
    std::env::var(name)
        .ok()
        .and_then(|value| value.trim().parse::<u64>().ok())
        .map(Duration::from_secs)
}

fn read_usize_env(name: &str) -> Option<usize> {
    std::env::var(name)
        .ok()
        .and_then(|value| value.trim().parse::<usize>().ok())
}

/// Cumulative counters used to prove cache behaviour in tests and to diagnose
/// effectiveness in production.
#[derive(Debug, Default)]
struct CacheCounters {
    hits: AtomicU64,
    stale_hits: AtomicU64,
    coalesced_waits: AtomicU64,
    origin_loads: AtomicU64,
    refresh_errors: AtomicU64,
}

/// Point-in-time copy of the cache counters.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AdminReadModelCacheSnapshot {
    /// Requests answered from a fresh snapshot.
    pub hits: u64,
    /// Requests answered from a stale snapshot while a refresh ran.
    pub stale_hits: u64,
    /// Requests that waited behind a coalesced load and reused its result.
    pub coalesced_waits: u64,
    /// Origin loads that actually reached the store.
    pub origin_loads: u64,
    /// Background refreshes that failed.
    pub refresh_errors: u64,
    /// Scopes currently stored.
    pub entries: usize,
}

struct CacheEntry<V> {
    value: Arc<V>,
    stored_at: Instant,
    refreshing: bool,
    /// Monotonic millisecond timestamp of the last request for this scope,
    /// relative to the cache epoch. Updated through a shared reference so a
    /// cache hit never needs the map's write lock.
    last_access_millis: AtomicU64,
}

enum CacheLookup<V> {
    Fresh(Arc<V>),
    Stale(Arc<V>),
    Expired,
}

type CacheLoader<K, V> =
    Arc<dyn Fn(K) -> Pin<Box<dyn Future<Output = DomainResult<V>> + Send>> + Send + Sync>;

struct ReadModelCache<K, V> {
    model: &'static str,
    config: AdminReadModelCacheConfig,
    loader: CacheLoader<K, V>,
    entries: DashMap<K, CacheEntry<V>>,
    gates: Box<[AsyncMutex<()>]>,
    epoch: Instant,
    maintenance_started: AtomicBool,
    counters: CacheCounters,
}

impl<K, V> ReadModelCache<K, V>
where
    K: Clone + Eq + Hash + Send + Sync + 'static,
    V: Clone + Send + Sync + 'static,
{
    fn new(
        model: &'static str,
        config: AdminReadModelCacheConfig,
        loader: CacheLoader<K, V>,
    ) -> Self {
        let gates = (0..COALESCING_GATE_STRIPES)
            .map(|_| AsyncMutex::new(()))
            .collect::<Vec<_>>()
            .into_boxed_slice();
        Self {
            model,
            config,
            loader,
            entries: DashMap::new(),
            gates,
            epoch: Instant::now(),
            maintenance_started: AtomicBool::new(false),
            counters: CacheCounters::default(),
        }
    }

    async fn get(self: &Arc<Self>, key: K) -> DomainResult<V> {
        if !self.config.caching_enabled() {
            return self.load_coalesced(key).await;
        }
        self.ensure_maintenance();
        match self.lookup(&key) {
            Some(CacheLookup::Fresh(value)) => {
                self.counters.hits.fetch_add(1, Ordering::Relaxed);
                Ok((*value).clone())
            }
            Some(CacheLookup::Stale(value)) => {
                self.counters.stale_hits.fetch_add(1, Ordering::Relaxed);
                self.refresh_in_background(&key);
                Ok((*value).clone())
            }
            Some(CacheLookup::Expired) => self.load_coalesced(key).await,
            None => self.load_coalesced(key).await,
        }
    }

    fn lookup(&self, key: &K) -> Option<CacheLookup<V>> {
        let entry = self.entries.get(key)?;
        entry
            .last_access_millis
            .store(self.elapsed_millis(), Ordering::Relaxed);
        let age = entry.stored_at.elapsed();
        let value = Arc::clone(&entry.value);
        drop(entry);
        if age < self.config.fresh_ttl {
            Some(CacheLookup::Fresh(value))
        } else if age < self.config.stale_window() {
            Some(CacheLookup::Stale(value))
        } else {
            Some(CacheLookup::Expired)
        }
    }

    async fn load_coalesced(self: &Arc<Self>, key: K) -> DomainResult<V> {
        let gate = self.gate(&key);
        let _guard = gate.lock().await;
        // Another waiter may have refreshed while this task queued for the gate.
        if let Some(CacheLookup::Fresh(value)) = self.lookup(&key) {
            self.counters
                .coalesced_waits
                .fetch_add(1, Ordering::Relaxed);
            return Ok((*value).clone());
        }
        match self.lookup(&key) {
            Some(CacheLookup::Fresh(value)) | Some(CacheLookup::Stale(value)) => {
                self.counters.coalesced_waits.fetch_add(1, Ordering::Relaxed);
                return Ok((*value).clone());
            }
            _ => {}
        }
        let started = Instant::now();
        let value = (self.loader)(key.clone()).await?;
        tracing::debug!(
            model = self.model,
            elapsed_ms = started.elapsed().as_millis() as u64,
            "admin read model origin load"
        );
        self.counters.origin_loads.fetch_add(1, Ordering::Relaxed);
        if self.config.caching_enabled() {
            self.store(key, Arc::new(value.clone()), false);
        }
        // A waiter that arrives after expiry finds no entry after its gate. It
        // may also observe the loader's new value even when it skipped the first lookup.
        Ok(value)
    }

    fn refresh_in_background(self: &Arc<Self>, key: &K) {
        if !self.begin_refresh(key) {
            return;
        }
        let Ok(handle) = tokio::runtime::Handle::try_current() else {
            self.end_refresh(key);
            return;
        };
        let cache = Arc::clone(self);
        let key = key.clone();
        // Detached on purpose: the request must not wait for the refresh. The
        // task owns only the cache `Arc` and one key, and is cancelled with the
        // runtime, so there is no leak past process shutdown.
        handle.spawn(async move {
            cache.refresh(key).await;
        });
    }

    async fn refresh(self: &Arc<Self>, key: K) {
        let started = Instant::now();
        match (self.loader)(key.clone()).await {
            Ok(value) => {
                tracing::debug!(
                    model = self.model,
                    elapsed_ms = started.elapsed().as_millis() as u64,
                    "admin read model background refresh"
                );
                self.counters.origin_loads.fetch_add(1, Ordering::Relaxed);
                // A background refresh must not extend the hot window: only an
                // incoming request touches `last_access_millis`, so a scope that
                // goes idle stops being refreshed once `hot_window` elapses
                // instead of keeping itself warm forever.
                self.store(key, Arc::new(value), true);
            }
            Err(error) => {
                self.counters.refresh_errors.fetch_add(1, Ordering::Relaxed);
                tracing::warn!(
                    model = self.model,
                    error = %error,
                    "admin read model background refresh failed; keeping the stale snapshot"
                );
                self.end_refresh(&key);
            }
        }
    }

    fn begin_refresh(&self, key: &K) -> bool {
        if let Some(mut entry) = self.entries.get_mut(key) {
            if !entry.refreshing {
                entry.refreshing = true;
                return true;
            }
        }
        false
    }

    fn end_refresh(&self, key: &K) {
        if let Some(mut entry) = self.entries.get_mut(key) {
            entry.refreshing = false;
        }
    }

    fn store(&self, key: K, value: Arc<V>, keep_timestamp: bool) {
        if self.entries.len() >= self.config.max_entries && !self.entries.contains_key(&key) {
            self.evict_one();
        }
        // A background refresh must not make an idle scope look active again:
        // only an incoming request (which touches the entry through `lookup`)
        // extends the hot window. On a cold load there is no entry yet, so the
        // request that caused it becomes the access timestamp.
        let existing = keep_timestamp.then(|| self.entries.get(&key)).flatten();
        let last_access_millis = existing.as_ref()
            .map(|entry| entry.last_access_millis.load(Ordering::Relaxed))
            .unwrap_or_else(|| self.elapsed_millis());
        let stored_at = existing.as_ref().map(|entry| entry.stored_at).unwrap_or_else(Instant::now);
        drop(existing);
        self.entries.insert(
            key,
            CacheEntry {
                value,
                stored_at,
                refreshing: false,
            last_access_millis: AtomicU64::new(last_access_millis),
            },
        );
    }

    /// Drops expired scopes first, then the least recently stored scope. The
    /// iterator is released before removal so a shard guard is never held while
    /// taking another shard's write lock.
    fn evict_one(&self) {
        let stale_window = self.config.stale_window();
        self.entries
            .retain(|_, entry| entry.stored_at.elapsed() < stale_window);
        if self.entries.len() < self.config.max_entries {
            return;
        }
        let mut oldest: Option<(K, Instant)> = None;
        for entry in self.entries.iter() {
            let candidate = oldest
                .as_ref()
                .is_none_or(|(_, stored_at)| entry.stored_at < *stored_at);
            if candidate {
                oldest = Some((entry.key().clone(), entry.stored_at));
            }
        }
        if let Some((key, _)) = oldest {
            self.entries.remove(&key);
        }
    }

    fn gate(&self, key: &K) -> &AsyncMutex<()> {
        let mut hasher = DefaultHasher::new();
        key.hash(&mut hasher);
        let index = (hasher.finish() as usize) % self.gates.len();
        &self.gates[index]
    }

    fn elapsed_millis(&self) -> u64 {
        self.epoch.elapsed().as_millis().min(u64::MAX as u128) as u64
    }

    /// Starts the one background refresher that keeps requested scopes warm.
    ///
    /// The task holds only a `Weak` reference: when the store (and therefore the
    /// cache) is dropped, the loop exits on its next tick instead of keeping the
    /// cache alive. It is started lazily from the first read because the cache
    /// is constructed while the router is assembled, not inside the runtime.
    fn ensure_maintenance(self: &Arc<Self>) {
        if !self.config.background_refresh_enabled() {
            return;
        }
        if self.maintenance_started.swap(true, Ordering::AcqRel) {
            return;
        }
        let Ok(handle) = tokio::runtime::Handle::try_current() else {
            self.maintenance_started.store(false, Ordering::Release);
            return;
        };
        let weak = Arc::downgrade(self);
        let interval = self.config.refresh_interval;
        // Detached on purpose: the task owns one `Weak` handle, stops when the
        // cache is gone, and never blocks a request. It is cancelled with the
        // runtime at process shutdown.
        handle.spawn(async move {
            let mut ticker = tokio::time::interval(interval);
            ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
            loop {
                ticker.tick().await;
                let Some(cache) = weak.upgrade() else {
                    return;
                };
                cache.refresh_hot_entries();
            }
        });
    }

    /// Queues a background refresh for every hot scope whose snapshot is stale.
    ///
    /// Entries are collected before any refresh starts so the `DashMap` iterator
    /// is released without holding a shard guard across task spawning.
    fn refresh_hot_entries(self: &Arc<Self>) {
        let now = self.elapsed_millis();
        let hot_window = self.config.hot_window.as_millis().min(u64::MAX as u128) as u64;
        let fresh_ttl = self.config.fresh_ttl;
        let mut due: Vec<(u64, K)> = Vec::new();
        for entry in self.entries.iter() {
            let last_access = entry.last_access_millis.load(Ordering::Relaxed);
            if now.saturating_sub(last_access) >= hot_window {
                continue;
            }
            if entry.stored_at.elapsed() < fresh_ttl {
                continue;
            }
            due.push((last_access, entry.key().clone()));
        }
        // Refresh the most recently requested scopes first, and cap the work of
        // one tick so a large hot set cannot amplify origin load without bound.
        due.sort_unstable_by_key(|entry| std::cmp::Reverse(entry.0));
        due.truncate(self.config.max_hot_refreshes);
        for (_, key) in due {
            self.refresh_in_background(&key);
        }
    }

    fn snapshot(&self) -> AdminReadModelCacheSnapshot {
        AdminReadModelCacheSnapshot {
            hits: self.counters.hits.load(Ordering::Relaxed),
            stale_hits: self.counters.stale_hits.load(Ordering::Relaxed),
            coalesced_waits: self.counters.coalesced_waits.load(Ordering::Relaxed),
            origin_loads: self.counters.origin_loads.load(Ordering::Relaxed),
            refresh_errors: self.counters.refresh_errors.load(Ordering::Relaxed),
            entries: self.entries.len(),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
struct DashboardCacheKey {
    tenant_id: i64,
    organization_id: i64,
}

impl DashboardCacheKey {
    fn from_query(query: &AdminDashboardQuery) -> Self {
        Self {
            tenant_id: query.subject.tenant_id,
            organization_id: query.subject.organization_id,
        }
    }
}

/// Dashboard overview cache decorator.
#[derive(Clone)]
pub struct CachedAdminDashboardReadStore {
    cache: Arc<ReadModelCache<DashboardCacheKey, AdminDashboardSnapshot>>,
}

impl CachedAdminDashboardReadStore {
    /// Wraps `store` with the given cache policy.
    pub fn new(
        store: Arc<dyn AdminDashboardReadStore + Send + Sync>,
        config: AdminReadModelCacheConfig,
    ) -> Self {
        let loader: CacheLoader<DashboardCacheKey, AdminDashboardSnapshot> = Arc::new(move |key| {
            let store = Arc::clone(&store);
            Box::pin(async move {
                store
                    .load_dashboard(AdminDashboardQuery {
                        subject: AdminDashboardSubject {
                            tenant_id: key.tenant_id,
                            organization_id: key.organization_id,
                            operator_id: 0,
                            operator_type: 0,
                        },
                    })
                    .await
            })
        });
        Self {
            cache: Arc::new(ReadModelCache::new("admin.dashboard", config, loader)),
        }
    }

    /// Current cache counters.
    #[must_use]
    pub fn metrics(&self) -> AdminReadModelCacheSnapshot {
        self.cache.snapshot()
    }
}

impl AdminDashboardReadStore for CachedAdminDashboardReadStore {
    fn load_dashboard<'a>(&'a self, query: AdminDashboardQuery) -> AdminDashboardReadFuture<'a> {
        Box::pin(async move {
            let key = DashboardCacheKey::from_query(&query);
            self.cache.get(key).await
        })
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
enum AnalyticsWindowKey {
    /// Window derived from `time_range`; its timestamps move between refreshes.
    Default,
    /// Caller-supplied window; the exact boundary defines the cache identity.
    Explicit {
        start_time: String,
        end_time: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
struct AnalyticsCacheKey {
    tenant_id: i64,
    organization_id: i64,
    time_range: AdminAnalyticsTimeRange,
    window: AnalyticsWindowKey,
    limit: i64,
}

impl AnalyticsCacheKey {
    fn from_query(query: &AdminAnalyticsQuery) -> Self {
        Self {
            tenant_id: query.subject.tenant_id,
            organization_id: query.subject.organization_id,
            time_range: query.time_range,
            window: if query.window_is_default {
                AnalyticsWindowKey::Default
            } else {
                AnalyticsWindowKey::Explicit {
                    start_time: query.start_time.clone(),
                    end_time: query.end_time.clone(),
                }
            },
            limit: query.limit,
        }
    }
}

/// Analytics overview cache decorator.
#[derive(Clone)]
pub struct CachedAdminAnalyticsReadStore {
    cache: Arc<ReadModelCache<AnalyticsCacheKey, AdminAnalyticsSnapshot>>,
}

impl CachedAdminAnalyticsReadStore {
    /// Wraps `store` with the given cache policy.
    pub fn new(
        store: Arc<dyn AdminAnalyticsReadStore + Send + Sync>,
        config: AdminReadModelCacheConfig,
    ) -> Self {
        let loader: CacheLoader<AnalyticsCacheKey, AdminAnalyticsSnapshot> = Arc::new(move |key| {
            let store = Arc::clone(&store);
            Box::pin(async move {
                let (start_time, end_time) = match &key.window {
                    AnalyticsWindowKey::Default => key.time_range.default_window(),
                    AnalyticsWindowKey::Explicit {
                        start_time,
                        end_time,
                    } => (start_time.clone(), end_time.clone()),
                };
                store
                    .load_admin_analytics(AdminAnalyticsQuery {
                        subject: AdminAnalyticsSubject {
                            tenant_id: key.tenant_id,
                            organization_id: key.organization_id,
                            operator_id: 0,
                            operator_type: 0,
                        },
                        time_range: key.time_range,
                        start_time,
                        end_time,
                        limit: key.limit,
                        window_is_default: matches!(key.window, AnalyticsWindowKey::Default),
                    })
                    .await
            })
        });
        Self {
            cache: Arc::new(ReadModelCache::new("admin.analytics", config, loader)),
        }
    }

    /// Current cache counters.
    #[must_use]
    pub fn metrics(&self) -> AdminReadModelCacheSnapshot {
        self.cache.snapshot()
    }
}

impl AdminAnalyticsReadStore for CachedAdminAnalyticsReadStore {
    fn load_admin_analytics<'a>(
        &'a self,
        query: AdminAnalyticsQuery,
    ) -> AdminAnalyticsReadFuture<'a> {
        Box::pin(async move {
            let key = AnalyticsCacheKey::from_query(&query);
            self.cache.get(key).await
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicUsize;
    use std::time::Duration;

    use crate::domain::DecimalValue;

    struct CountingDashboardStore {
        loads: AtomicUsize,
        delay: Duration,
        fail: std::sync::atomic::AtomicBool,
    }

    impl CountingDashboardStore {
        fn new(delay: Duration) -> Self {
            Self {
                loads: AtomicUsize::new(0),
                delay,
                fail: std::sync::atomic::AtomicBool::new(false),
            }
        }

        fn loads(&self) -> usize {
            self.loads.load(Ordering::Relaxed)
        }
    }

    impl AdminDashboardReadStore for CountingDashboardStore {
        fn load_dashboard<'a>(
            &'a self,
            query: AdminDashboardQuery,
        ) -> AdminDashboardReadFuture<'a> {
            Box::pin(async move {
                self.loads.fetch_add(1, Ordering::Relaxed);
                if !self.delay.is_zero() {
                    tokio::time::sleep(self.delay).await;
                }
                if self.fail.load(Ordering::Relaxed) {
                    return Err(crate::domain::DomainError::new("origin unavailable"));
                }
                Ok(AdminDashboardSnapshot {
                    active_users: query.subject.tenant_id,
                    ..AdminDashboardSnapshot::default()
                })
            })
        }
    }

    struct CountingAnalyticsStore {
        loads: AtomicUsize,
    }

    impl AdminAnalyticsReadStore for CountingAnalyticsStore {
        fn load_admin_analytics<'a>(
            &'a self,
            query: AdminAnalyticsQuery,
        ) -> AdminAnalyticsReadFuture<'a> {
            Box::pin(async move {
                self.loads.fetch_add(1, Ordering::Relaxed);
                Ok(analytics_snapshot(&query))
            })
        }
    }

    fn analytics_snapshot(query: &AdminAnalyticsQuery) -> AdminAnalyticsSnapshot {
        AdminAnalyticsSnapshot {
            time_range: query.time_range,
            start_time: query.start_time.clone(),
            end_time: query.end_time.clone(),
            limit: query.limit,
            summary: crate::ports::AdminAnalyticsSummary {
                total_users: 1,
                active_users: 1,
                active_models: 1,
                total_requests: 1,
                successful_requests: 1,
                failed_requests: 0,
                total_tokens: DecimalValue::ZERO,
                total_points: DecimalValue::ZERO,
                upstream_cost: DecimalValue::ZERO,
                average_tokens_per_request: DecimalValue::ZERO,
                average_points_per_request: DecimalValue::ZERO,
                error_rate: DecimalValue::ZERO,
            },
            trend: Vec::new(),
            user_rankings: crate::ports::AdminAnalyticsUserRankings::default(),
            model_rankings: crate::ports::AdminAnalyticsModelRankings::default(),
            model_distribution: Vec::new(),
            modality_distribution: Vec::new(),
            insights: Vec::new(),
        }
    }

    fn dashboard_query(tenant_id: i64, organization_id: i64) -> AdminDashboardQuery {
        AdminDashboardQuery {
            subject: AdminDashboardSubject {
                tenant_id,
                organization_id,
                operator_id: 7,
                operator_type: 2,
            },
        }
    }

    fn analytics_query(time_range: AdminAnalyticsTimeRange) -> AdminAnalyticsQuery {
        AdminAnalyticsQuery {
            subject: AdminAnalyticsSubject {
                tenant_id: 100_001,
                organization_id: 0,
                operator_id: 7,
                operator_type: 2,
            },
            time_range,
            start_time: "2026-01-01T00:00:00Z".to_owned(),
            end_time: "2026-01-31T00:00:00Z".to_owned(),
            limit: 10,
            window_is_default: false,
        }
    }

    fn fast_config() -> AdminReadModelCacheConfig {
        AdminReadModelCacheConfig {
            fresh_ttl: Duration::from_secs(60),
            stale_ttl: Duration::from_secs(60),
            max_entries: 64,
            ..AdminReadModelCacheConfig::default()
        }
    }

    #[tokio::test]
    async fn fresh_reads_do_not_reach_the_origin() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(origin.clone(), fast_config());

        let first = store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("first load");
        let second = store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("cached load");

        assert_eq!(1, origin.loads());
        assert_eq!(first, second);
        assert_eq!(1, store.metrics().hits);
        assert_eq!(1, store.metrics().origin_loads);
    }

    #[tokio::test]
    async fn concurrent_cold_reads_collapse_to_one_origin_load() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::from_millis(50)));
        let store = CachedAdminDashboardReadStore::new(origin.clone(), fast_config());

        let mut tasks = Vec::new();
        for _ in 0..32 {
            let store = store.clone();
            tasks.push(tokio::spawn(async move {
                store
                    .load_dashboard(dashboard_query(1, 2))
                    .await
                    .expect("concurrent load")
            }));
        }
        for task in tasks {
            task.await.expect("task must not panic");
        }

        assert_eq!(
            1,
            origin.loads(),
            "a cold herd must produce one origin load"
        );
        let metrics = store.metrics();
        assert_eq!(1, metrics.origin_loads);
        assert!(metrics.coalesced_waits + metrics.hits >= 31);
    }

    #[tokio::test]
    async fn tenant_scopes_are_cached_independently() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(origin.clone(), fast_config());

        store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("first tenant");
        store
            .load_dashboard(dashboard_query(3, 4))
            .await
            .expect("second tenant");

        assert_eq!(2, origin.loads());
    }

    #[tokio::test]
    async fn stale_reads_return_immediately_and_refresh_once() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(
            origin.clone(),
            AdminReadModelCacheConfig {
                fresh_ttl: Duration::from_millis(20),
                stale_ttl: Duration::from_secs(60),
                max_entries: 64,
                ..AdminReadModelCacheConfig::default()
            },
        );

        let fresh = store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("initial load");
        tokio::time::sleep(Duration::from_millis(30)).await;

        let stale = store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("stale load");
        assert_eq!(fresh, stale);
        assert_eq!(1, origin.loads());
        assert_eq!(1, store.metrics().stale_hits);

        for _ in 0..100 {
            if origin.loads() == 2 {
                break;
            }
            tokio::time::sleep(Duration::from_millis(1)).await;
        }

        assert_eq!(2, origin.loads(), "exactly one background refresh");
        let refreshed = store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("refreshed load");
        assert_eq!(fresh, refreshed);
    }

    #[tokio::test]
    async fn failed_refresh_keeps_serving_the_last_good_snapshot() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(
            origin.clone(),
            AdminReadModelCacheConfig {
                fresh_ttl: Duration::from_millis(10),
                stale_ttl: Duration::from_secs(60),
                max_entries: 64,
                ..AdminReadModelCacheConfig::default()
            },
        );

        store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("initial load");
        origin.fail.store(true, Ordering::Relaxed);
        tokio::time::sleep(Duration::from_millis(20)).await;

        let snapshot = store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("stale snapshot must survive an origin failure");
        assert_eq!(1, snapshot.active_users);
        assert_eq!(1, store.metrics().stale_hits);
    }

    #[tokio::test]
    async fn hot_scopes_refresh_in_the_background_without_requests() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::from_millis(80)));
        let store = CachedAdminDashboardReadStore::new(
            origin.clone(),
            AdminReadModelCacheConfig {
                fresh_ttl: Duration::from_millis(10),
                stale_ttl: Duration::from_secs(60),
                max_entries: 8,
                hot_window: Duration::from_secs(10),
                refresh_interval: Duration::from_millis(20),
                max_hot_refreshes: 8,
            },
        );

        store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("initial load");
        assert_eq!(1, origin.loads());

        for _ in 0..100 {
            if origin.loads() >= 2 {
                break;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        assert!(
            origin.loads() >= 2,
            "a hot scope must be refreshed without an incoming request"
        );

        // A hot read is served from memory even while a background refresh is
        // running: the origin delay must not leak into the request latency.
        let started = Instant::now();
        let snapshot = store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("hot read");
        let elapsed = started.elapsed();
        assert_eq!(1, snapshot.active_users);
        assert!(
            elapsed < Duration::from_millis(40),
            "hot read waited for the origin: {elapsed:?}"
        );
    }

    #[tokio::test]
    async fn inactive_scopes_stop_refreshing_after_the_hot_window() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(
            origin.clone(),
            AdminReadModelCacheConfig {
                fresh_ttl: Duration::from_millis(10),
                stale_ttl: Duration::from_secs(5),
                max_entries: 8,
                hot_window: Duration::from_millis(60),
                refresh_interval: Duration::from_millis(20),
                max_hot_refreshes: 8,
            },
        );

        store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("initial load");
        tokio::time::sleep(Duration::from_millis(250)).await;
        let settled = origin.loads();
        tokio::time::sleep(Duration::from_millis(250)).await;
        assert_eq!(
            settled,
            origin.loads(),
            "a scope idle past the hot window must stop refreshing"
        );
    }

    #[tokio::test]
    async fn expired_snapshot_is_not_served_after_the_stale_window() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(
            origin.clone(),
            AdminReadModelCacheConfig {
                fresh_ttl: Duration::ZERO,
                stale_ttl: Duration::from_millis(1),
                max_entries: 64,
                ..AdminReadModelCacheConfig::default()
            },
        );

        store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("initial load");
        tokio::time::sleep(Duration::from_millis(5)).await;
        origin.fail.store(true, Ordering::Relaxed);

        assert!(
            store.load_dashboard(dashboard_query(1, 2)).await.is_err(),
            "an expired snapshot must not outlive the stale window"
        );
    }

    #[tokio::test]
    async fn disabled_cache_always_reads_the_origin() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(
            origin.clone(),
            AdminReadModelCacheConfig {
                fresh_ttl: Duration::ZERO,
                stale_ttl: Duration::ZERO,
                max_entries: 64,
                ..AdminReadModelCacheConfig::default()
            },
        );

        for _ in 0..3 {
            store
                .load_dashboard(dashboard_query(1, 2))
                .await
                .expect("uncached load");
        }
        assert_eq!(3, origin.loads());
        assert_eq!(0, store.metrics().entries);
    }

    #[tokio::test]
    async fn entry_count_stays_bounded() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(
            origin.clone(),
            AdminReadModelCacheConfig {
                fresh_ttl: Duration::from_secs(60),
                stale_ttl: Duration::from_secs(60),
                max_entries: 4,
                ..AdminReadModelCacheConfig::default()
            },
        );

        for tenant in 0..12 {
            store
                .load_dashboard(dashboard_query(tenant, 0))
                .await
                .expect("bounded load");
        }

        assert!(store.metrics().entries <= 4);
    }

    #[tokio::test]
    async fn analytics_windows_and_limits_are_distinct_cache_entries() {
        let origin = Arc::new(CountingAnalyticsStore {
            loads: AtomicUsize::new(0),
        });
        let store = CachedAdminAnalyticsReadStore::new(origin.clone(), fast_config());

        store
            .load_admin_analytics(analytics_query(AdminAnalyticsTimeRange::Daily))
            .await
            .expect("daily");
        store
            .load_admin_analytics(analytics_query(AdminAnalyticsTimeRange::Daily))
            .await
            .expect("daily cached");
        store
            .load_admin_analytics(analytics_query(AdminAnalyticsTimeRange::Weekly))
            .await
            .expect("weekly");

        assert_eq!(2, origin.loads.load(Ordering::Relaxed));
        assert_eq!(1, store.metrics().hits);
    }

    #[tokio::test]
    async fn default_analytics_windows_share_one_cache_entry_across_minutes() {
        let origin = Arc::new(CountingAnalyticsStore {
            loads: AtomicUsize::new(0),
        });
        let store = CachedAdminAnalyticsReadStore::new(origin.clone(), fast_config());

        let mut first = analytics_query(AdminAnalyticsTimeRange::Daily);
        first.window_is_default = true;
        let mut second = analytics_query(AdminAnalyticsTimeRange::Daily);
        second.window_is_default = true;
        second.start_time = "2026-02-01T10:00:00Z".to_owned();
        second.end_time = "2026-03-03T10:00:00Z".to_owned();

        store.load_admin_analytics(first).await.expect("first");
        store.load_admin_analytics(second).await.expect("second");

        assert_eq!(
            1,
            origin.loads.load(Ordering::Relaxed),
            "a defaulted window must not change the cache identity when now() moves"
        );

        let mut explicit = analytics_query(AdminAnalyticsTimeRange::Daily);
        explicit.window_is_default = false;
        store
            .load_admin_analytics(explicit)
            .await
            .expect("explicit");
        assert_eq!(2, origin.loads.load(Ordering::Relaxed));
    }

    #[tokio::test]
    async fn fresh_hits_are_memory_reads() {
        let origin = Arc::new(CountingDashboardStore::new(Duration::ZERO));
        let store = CachedAdminDashboardReadStore::new(origin.clone(), fast_config());
        store
            .load_dashboard(dashboard_query(1, 2))
            .await
            .expect("warmup");

        let started = Instant::now();
        for _ in 0..10_000 {
            store
                .load_dashboard(dashboard_query(1, 2))
                .await
                .expect("cached hit");
        }
        let elapsed = started.elapsed();

        assert_eq!(1, origin.loads());
        // Memory-only hits; this bound is deliberately loose so a slow CI host
        // still passes while a regression that reaches the database cannot.
        assert!(
            elapsed < Duration::from_secs(2),
            "10k cache hits took {elapsed:?}"
        );
    }
}
