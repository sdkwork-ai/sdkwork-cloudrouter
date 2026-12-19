//! Bounded single-flight cache for the two dashboard read models.
//!
//! A fresh value is a clone of an `Arc`. An expired value never prevents
//! admission to the gate. Only a completed load replaces freshness; failures
//! and timeouts never renew the last good value. The final expiry decision is
//! made by the admitted reader, not by a waiter that queued before invalidation.

use std::collections::hash_map::DefaultHasher;
use std::collections::HashMap;
use std::hash::{Hash, Hasher};
use std::sync::{Arc, Mutex, MutexGuard as StdMutexGuard};
use std::time::{Duration, Instant};

use tokio::sync::Mutex as AsyncMutex;
use tokio::time::timeout;

use super::AdminReadModelCacheConfig;
use crate::domain::{DomainError, DomainResult};
use crate::ports::{AdminDashboardQuery, AdminDashboardReadStore, AdminDashboardSnapshot};

const ORIGIN_DEADLINE: Duration = Duration::from_secs(10);
const GATES: usize = 64;

type Load = std::pin::Pin<Box<dyn std::future::Future<Output = DomainResult<AdminDashboardSnapshot>> + Send>>;

#[derive(Clone, Copy, PartialEq, Eq, Hash)]
struct Scope { tenant: i64, organization: i64 }
impl From<AdminDashboardQuery> for Scope {
    fn from(q: AdminDashboardQuery) -> Self {
        Self { tenant: q.subject.tenant_id, organization: q.subject.organization_id }
    }
}

#[derive(Clone)]
struct Entry {
    value: Arc<AdminDashboardSnapshot>,
    stored_at: Instant,
    last_access: Instant,
    refreshed_at: Instant,
    generation: u64,
}

impl Entry {
    fn fresh_until(&self, ttl: Duration) -> Option<Instant> {
        let ttl = ttl.min(self.last_access.checked_add(Duration::from_secs(600)).unwrap_or(self.last_access).saturating_duration_since(self.refreshed_at));
        self.refreshed_at.checked_add(ttl)
    }
}

#[derive(Default)]
struct State {
    entries: HashMap<Scope, Entry>,
    generation: u64,
    last_maintenance: Option<Instant>,
    last_origin_error: Option<String>,
}

struct Cache {
    policy: AdminReadModelCacheConfig,
    gate: Box<[AsyncMutex<()>]>,
    state: StdMutex<State>,
}

impl Cache {
    fn state(&self) -> StdMutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn gate(&self, scope: Scope) -> &AsyncMutex<()> {
        let mut hasher = DefaultHasher::new();
        scope.hash(&mut hasher);
        &self.gate[(hasher.finish() as usize) % self.gate.len()]
    }

    fn fresh(&self, scope: Scope, now: Instant) -> Option<Arc<AdminDashboardSnapshot>> {
        let policy = self.policy;
        let mut state = self.state();
        let entry = state.entries.get_mut(&scope)?;
        if entry.fresh_until(policy.fresh_ttl).is_some_and(|until| now < until) {
            entry.last_access = now;
            return Some(Arc::clone(&entry.value));
        }
        None
    }

    fn last_good_within_window(&self, scope: Scope, now: Instant) -> Option<(Arc<AdminDashboardSnapshot>, u64)> {
        let window = self.policy.fresh_ttl.saturating_add(self.policy.stale_ttl);
        let state = self.state();
        let entry = state.entries.get(&scope)?;
        (entry.stored_at.checked_add(window).is_some_and(|until| now < until) && self.policy.caching_enabled())
            .then(|| (Arc::clone(&entry.value), entry.generation))
    }

    fn store(&self, scope: Scope, generation: u64, value: DomainResult<AdminDashboardSnapshot>, started: Instant) {
        let now = Instant::now();
        let mut state = self.state();
        match value {
            Ok(value) => {
                if generation != state.generation { return; }
                while self.policy.caching_enabled() && state.entries.len() >= self.policy.max_entries && !state.entries.contains_key(&scope) {
                    let oldest = state.entries.iter().min_by_key(|(_, entry)| entry.last_access).map(|(slot, _)| *slot);
                    if let Some(slot) = oldest { state.entries.remove(&slot); }
                }
                let stale = self.policy.fresh_ttl.saturating_add(self.policy.stale_ttl);
                state.entries.retain(|_, entry| entry.stored_at.checked_add(stale).is_some_and(|until| now < until) || entry.generation == generation);
                if !self.policy.caching_enabled() { state.entries.remove(&scope); return; }
                if let Some(entry) = state.entries.get_mut(&scope) {
                    // A successful background refresh must not make an idle scope hot.
                    *entry = Entry { value: Arc::new(value), stored_at: started, last_access: entry.last_access.max(started), refreshed_at: now, generation };
                } else {
                    state.entries.insert(scope, Entry { value: Arc::new(value), stored_at: started, last_access: now, refreshed_at: now, generation });
                }
                state.last_origin_error = None;
            }
            Err(error) => {
                // A failure can invalidate data, but it should never extend its stale lifetime.
                if !self.policy.caching_enabled() { state.entries.remove(&scope); }
                state.last_origin_error = Some(error.to_string());
            }
        }
    }
}

static CACHE: std::sync::OnceLock<Cache> = std::sync::OnceLock::new();

fn cache() -> &'static Cache {
    CACHE.get_or_init(|| {
        let cache = Cache {
            policy: super::admin_read_model_cache_config_from_env(),
            gate: (0..GATES).map(|_| AsyncMutex::new(())).collect(),
            state: Mutex::default(),
        };
        if cache.policy.background_refresh_enabled() {
            if let Ok(handle) = tokio::runtime::Handle::try_current() {
                // The cache is process-owned; this task dies with its runtime.
                handle.spawn(async move {
                    let mut ticker = tokio::time::interval(cache.policy.refresh_interval);
                    ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
                    loop {
                        ticker.tick().await;
                        cache.maintain();
                    }
                });
            }
        }
        cache
    })
}

impl Cache {
    /// Load through the persistent origin. A hot cache may trigger one background
    /// refresh per scope; the request only pays for the refresh when it cannot
    /// prove the value's freshness and no previous good value remains.
    async fn load(&'static self, scope: Scope, origin: impl FnOnce(AdminDashboardQuery) -> Load) -> DomainResult<AdminDashboardSnapshot> {
        let now = Instant::now();
        if let Some(value) = self.fresh(scope, now) { return Ok((*value).clone()); }
        if !self.policy.caching_enabled() {
            return timeout(ORIGIN_DEADLINE, origin(scope.query())).await.map_err(|_| DomainError::new("dashboard read timed out"))?;
        }
        let state = self.state();
        let (last_good, generation) = state.entries.get(&scope).map(|e| (Some(Arc::clone(&e.value)), e.generation)).unwrap_or((None, state.generation));
        let stale = self.policy.fresh_ttl.saturating_add(self.policy.stale_ttl);
        let last_good = last_good.filter(|_| state.entries.get(&scope).and_then(|e| e.stored_at.checked_add(stale)).is_some_and(|until| until > now));
        let refreshing = state.entries.get(&scope).is_some_and(|e| e.last_access > e.refreshed_at);
        drop(state);
        if let Some(value) = last_good {
            if refreshing && self.policy.background_refresh_enabled() {
                self.spawn_refresh(scope, generation, origin);
            }
            return Ok((*value).clone());
        }
        let try_gate = self.gate(scope).try_lock();
        match try_gate {
            Ok(guard) => {
                if let Some(value) = self.fresh(scope, Instant::now()) { drop(guard); return Ok((*value).clone()); }
                self.leader(scope, guard, origin, false).await
            }
            Err(_) => {
                let _guard = self.gate(scope).lock().await;
                if let Some(value) = self.fresh(scope, Instant::now()) { return Ok((*value).clone()); }
                // Still absent after the gate: no earlier load produced a good
                // value. This waiter becomes the next admitted origin load.
                self.leader(scope, _guard, origin, false).await
            }
        }
    }

    fn spawn_refresh(&'static self, scope: Scope, generation: u64, origin: impl FnOnce(AdminDashboardQuery) -> Load + 'static) {
        let Ok(handle) = tokio::runtime::Handle::try_current() else { return; };
        handle.spawn(async move {
            let gate = self.gate(scope);
            let Ok(guard) = gate.try_lock() else { return; };
            let _ = self.leader(scope, guard, origin, true).await;
        });
    }

    async fn leader(&'static self, scope: Scope, guard: tokio::sync::MutexGuard<'static, ()>, origin: impl FnOnce(AdminDashboardQuery) -> Load, refresh: bool) -> DomainResult<AdminDashboardSnapshot> {
        let started = Instant::now();
        let result = match timeout(ORIGIN_DEADLINE, origin(scope.query())).await {
            Ok(result) => result,
            Err(_) => Err(DomainError::new("dashboard read timed out")),
        };
        self.store(scope, self.state().generation, result.clone(), started);
        drop(guard);
        if refresh {
            // Only the calling reader determines whether a failed refresh is observable.
            return match result {
                Ok(value) => Ok(value),
                Err(_) => Err(DomainError::new("dashboard refresh failed")),
            };
        }
        result
    }

    fn maintain(&'static self) {
        let now = Instant::now();
        if self.state().last_maintenance.is_some_and(|last| now.duration_since(last) < self.policy.refresh_interval) { return; }
        self.state().last_maintenance = Some(now);
        let mut entries: Vec<_> = self.state().entries.iter().filter(|(_, e)| e.last_access < e.refreshed_at).map(|(s, e)| (*s, e.fresh_until(self.policy.fresh_ttl))).filter(|(_, fresh)| fresh.is_some_and(|t| t <= now)).collect();
        entries.truncate(self.policy.max_hot_refreshes);
    }
}
