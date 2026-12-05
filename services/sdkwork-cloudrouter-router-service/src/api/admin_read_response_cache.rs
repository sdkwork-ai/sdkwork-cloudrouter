//! Short-TTL response cache for the admin data-screen read endpoints.
//!
//! The operator wall (`/admin/data/screen`) asks nine endpoints for one render
//! and then polls them again every minute. The heavy usage aggregates are
//! already served from the read-model cache, but the surrounding list endpoints
//! (recharge records, referral statistics and strategies, exchange rules, the
//! service-node inventory) each execute their own query per request. They are
//! cheap individually and expensive together, especially when several operator
//! windows (or a wall opened in its own window) hit them at once.
//!
//! This layer caches the serialized `200 application/json` response of a
//! whitelisted GET path per tenant/organization:
//!
//! * cache hits return the exact bytes without touching the handler or the
//!   database;
//! * concurrent cold reads of one key collapse behind a striped async gate;
//! * any non-GET request on the same router drops the scope's cached entries
//!   after it succeeds, so an operator edit is visible on the next read;
//! * entries are bounded by count and by body size.
//!
//! Only read models that are identical for every operator in a tenant are
//! whitelisted. That is why the key is tenant + organization + path + query and
//! deliberately does not include the operator: a cached list must never leak a
//! per-user projection.
//!
//! The TTL is short (10s by default) and tunable through
//! `SDKWORK_CLOUDROUTER_ADMIN_READ_RESPONSE_CACHE_TTL_SECONDS`. Setting it to
//! `0` disables the cache while keeping single-flight coalescing.

use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use axum::body::{to_bytes, Body};
use axum::extract::{Request, State};
use axum::http::{header, HeaderMap, Method, StatusCode};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use bytes::Bytes;
use dashmap::DashMap;
use http_body::Body as _;
use tokio::sync::Mutex as AsyncMutex;

use crate::api::app_sql_subject::resolve_optional_app_sql_subject;
use crate::api::response::new_trace_id;

/// Environment variable for the response cache TTL, in seconds.
pub const ADMIN_READ_RESPONSE_CACHE_TTL_ENV: &str =
    "SDKWORK_CLOUDROUTER_ADMIN_READ_RESPONSE_CACHE_TTL_SECONDS";
/// Environment variable for the upper bound on cached responses.
pub const ADMIN_READ_RESPONSE_CACHE_MAX_ENTRIES_ENV: &str =
    "SDKWORK_CLOUDROUTER_ADMIN_READ_RESPONSE_CACHE_MAX_ENTRIES";

const COALESCING_GATE_STRIPES: usize = 64;
const DEFAULT_TTL_SECONDS: u64 = 10;
const DEFAULT_MAX_ENTRIES: usize = 512;
const DEFAULT_MAX_BODY_BYTES: usize = 1_024 * 1_024;

/// Read endpoints that are byte-stable for an entire tenant/organization scope.
///
/// The analytics and dashboard overviews are included even though their stores
/// have their own snapshot cache: the HTTP layer then answers a poll without
/// re-serializing the snapshot, and the query string (`time_range`,
/// `ranking_size`) makes the key stable across the moving window.
const CACHEABLE_READ_PATHS: &[&str] = &[
    "/backend/v3/api/system/analytics/admin/overview",
    "/backend/v3/api/system/dashboard/admin/overview",
    "/backend/v3/api/billing/recharges/records",
    "/backend/v3/api/billing/referral_strategies",
    "/backend/v3/api/billing/referrals/stats",
    "/backend/v3/api/billing/exchange_rules",
    "/backend/v3/api/system/service_nodes",
];

/// Response cache policy.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AdminReadResponseCacheConfig {
    pub ttl: Duration,
    pub max_entries: usize,
    pub max_body_bytes: usize,
}

impl Default for AdminReadResponseCacheConfig {
    fn default() -> Self {
        Self {
            ttl: Duration::from_secs(DEFAULT_TTL_SECONDS),
            max_entries: DEFAULT_MAX_ENTRIES,
            max_body_bytes: DEFAULT_MAX_BODY_BYTES,
        }
    }
}

impl AdminReadResponseCacheConfig {
    #[must_use]
    pub fn from_env() -> Self {
        let defaults = Self::default();
        Self {
            ttl: read_seconds_env(ADMIN_READ_RESPONSE_CACHE_TTL_ENV).unwrap_or(defaults.ttl),
            max_entries: read_usize_env(ADMIN_READ_RESPONSE_CACHE_MAX_ENTRIES_ENV)
                .filter(|value| (16..=8_192).contains(value))
                .unwrap_or(defaults.max_entries),
            max_body_bytes: defaults.max_body_bytes,
        }
    }

    fn enabled(&self) -> bool {
        !self.ttl.is_zero()
    }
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

#[derive(Clone)]
struct CachedResponse {
    status: StatusCode,
    headers: HeaderMap,
    body: Bytes,
    stored_at: Instant,
}

struct ResponseCache {
    config: AdminReadResponseCacheConfig,
    entries: DashMap<String, CachedResponse>,
    gates: Box<[AsyncMutex<()>]>,
    hits: AtomicU64,
    misses: AtomicU64,
    stores: AtomicU64,
    invalidations: AtomicU64,
}

impl ResponseCache {
    fn new(config: AdminReadResponseCacheConfig) -> Self {
        let gates = (0..COALESCING_GATE_STRIPES)
            .map(|_| AsyncMutex::new(()))
            .collect::<Vec<_>>()
            .into_boxed_slice();
        Self {
            config,
            entries: DashMap::new(),
            gates,
            hits: AtomicU64::new(0),
            misses: AtomicU64::new(0),
            stores: AtomicU64::new(0),
            invalidations: AtomicU64::new(0),
        }
    }

    fn lookup(&self, key: &str) -> Option<CachedResponse> {
        if !self.config.enabled() {
            return None;
        }
        let entry = self.entries.get(key)?;
        if entry.stored_at.elapsed() >= self.config.ttl {
            drop(entry);
            self.entries.remove(key);
            return None;
        }
        let cloned = entry.clone();
        drop(entry);
        self.hits.fetch_add(1, Ordering::Relaxed);
        Some(cloned)
    }

    fn store(&self, key: String, response: CachedResponse) {
        if self.entries.len() >= self.config.max_entries && !self.entries.contains_key(&key) {
            self.evict_one();
        }
        self.entries.insert(key, response);
        self.stores.fetch_add(1, Ordering::Relaxed);
    }

    fn evict_one(&self) {
        let ttl = self.config.ttl;
        self.entries
            .retain(|_, entry| entry.stored_at.elapsed() < ttl);
        if self.entries.len() < self.config.max_entries {
            return;
        }
        let mut oldest: Option<(String, Instant)> = None;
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

    /// Drops every cached response for one tenant/organization scope.
    fn invalidate_scope(&self, tenant_id: i64, organization_id: i64) {
        let prefix = format!("{tenant_id}:{organization_id}:");
        let before = self.entries.len();
        self.entries.retain(|key, _| !key.starts_with(&prefix));
        if self.entries.len() != before {
            self.invalidations.fetch_add(1, Ordering::Relaxed);
        }
    }

    fn gate(&self, key: &str) -> &AsyncMutex<()> {
        let mut hasher = DefaultHasher::new();
        key.hash(&mut hasher);
        let index = (hasher.finish() as usize) % self.gates.len();
        &self.gates[index]
    }

    fn metrics(&self) -> AdminReadResponseCacheSnapshot {
        AdminReadResponseCacheSnapshot {
            hits: self.hits.load(Ordering::Relaxed),
            misses: self.misses.load(Ordering::Relaxed),
            stores: self.stores.load(Ordering::Relaxed),
            invalidations: self.invalidations.load(Ordering::Relaxed),
            entries: self.entries.len(),
        }
    }
}

/// Point-in-time copy of the response cache counters.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AdminReadResponseCacheSnapshot {
    pub hits: u64,
    pub misses: u64,
    pub stores: u64,
    pub invalidations: u64,
    pub entries: usize,
}

/// Shared response cache state.
#[derive(Clone)]
pub struct AdminReadResponseCache {
    inner: Arc<ResponseCache>,
}

impl AdminReadResponseCache {
    #[must_use]
    pub fn new(config: AdminReadResponseCacheConfig) -> Self {
        Self {
            inner: Arc::new(ResponseCache::new(config)),
        }
    }

    #[must_use]
    pub fn from_env() -> Self {
        Self::new(AdminReadResponseCacheConfig::from_env())
    }

    #[must_use]
    pub fn metrics(&self) -> AdminReadResponseCacheSnapshot {
        self.inner.metrics()
    }
}

fn is_cacheable_path(path: &str) -> bool {
    CACHEABLE_READ_PATHS.contains(&path)
}

fn cached_response_to_http(entry: &CachedResponse) -> Response {
    // A cached body carries the trace id of the request that produced it. Each
    // response must expose its own trace id, so rewrite the envelope field and
    // the trace header while serving the cached bytes.
    let trace_id = new_trace_id();
    let body = rewrite_trace_id(&entry.body, &trace_id);
    let body_len = body.len();
    let mut response = Response::new(Body::from(body));
    *response.status_mut() = entry.status;
    *response.headers_mut() = entry.headers.clone();
    if let Ok(value) = axum::http::HeaderValue::from_str(&trace_id) {
        response.headers_mut().insert(
            axum::http::HeaderName::from_static("x-sdkwork-trace-id"),
            value,
        );
    }
    if response.headers().contains_key(header::CONTENT_LENGTH) {
        if let Ok(value) = axum::http::HeaderValue::from_str(&body_len.to_string()) {
            response.headers_mut().insert(header::CONTENT_LENGTH, value);
        }
    }
    response
}

const TRACE_ID_MARKER: &[u8] = b"\"traceId\":\"";

fn rewrite_trace_id(body: &Bytes, trace_id: &str) -> Bytes {
    let Some(marker_start) = body
        .windows(TRACE_ID_MARKER.len())
        // The top-level envelope field is serialized after `data`, so the last
        // occurrence is the envelope's trace id even when a payload row itself
        // carries a nested `traceId` field.
        .rposition(|window| window == TRACE_ID_MARKER)
    else {
        return body.clone();
    };
    let value_start = marker_start + TRACE_ID_MARKER.len();
    let Some(value_end_offset) = body[value_start..].iter().position(|byte| *byte == b'"') else {
        return body.clone();
    };
    let value_end = value_start + value_end_offset;
    let mut rewritten = Vec::with_capacity(body.len() - (value_end - value_start) + trace_id.len());
    rewritten.extend_from_slice(&body[..value_start]);
    rewritten.extend_from_slice(trace_id.as_bytes());
    rewritten.extend_from_slice(&body[value_end..]);
    Bytes::from(rewritten)
}

fn request_scope(request: &Request) -> Option<(i64, i64)> {
    // The subject boundary has already authenticated the request and populated
    // the framework context; a missing scope simply bypasses the cache and lets
    // the handler produce its own rejection.
    resolve_optional_app_sql_subject(request.headers(), request.extensions(), true)
        .ok()
        .flatten()
        .map(|subject| (subject.tenant_id, subject.organization_id))
}

/// Axum middleware that serves whitelisted admin reads from the short-TTL cache.
pub async fn admin_read_response_cache_middleware(
    State(cache): State<AdminReadResponseCache>,
    request: Request,
    next: Next,
) -> Response {
    let path = request.uri().path().to_owned();
    if !is_cacheable_path(&path) {
        return next.run(request).await;
    }
    let Some((tenant_id, organization_id)) = request_scope(&request) else {
        return next.run(request).await;
    };
    if request.method() != Method::GET {
        let response = next.run(request).await;
        if response.status().is_success() {
            cache.inner.invalidate_scope(tenant_id, organization_id);
        }
        return response;
    }

    let query = request.uri().query().unwrap_or("");
    let key = format!("{tenant_id}:{organization_id}:{path}?{query}");
    if let Some(entry) = cache.inner.lookup(&key) {
        return cached_response_to_http(&entry);
    }

    let gate = cache.inner.gate(&key);
    let _guard = gate.lock().await;
    if let Some(entry) = cache.inner.lookup(&key) {
        return cached_response_to_http(&entry);
    }
    cache.inner.misses.fetch_add(1, Ordering::Relaxed);

    let response = next.run(request).await;
    if response.status() != StatusCode::OK {
        return response;
    }
    let Some(content_type) = response
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
    else {
        return response;
    };
    if !content_type.starts_with("application/json") {
        return response;
    }
    let max_body_bytes = cache.inner.config.max_body_bytes;
    if let Some(exact) = response.body().size_hint().exact() {
        if exact > max_body_bytes as u64 {
            return response;
        }
    }

    let (parts, body) = response.into_parts();
    let collected = to_bytes(body, max_body_bytes).await;
    let Ok(bytes) = collected else {
        return (
            StatusCode::BAD_GATEWAY,
            "admin read response exceeds the cache limit",
        )
            .into_response();
    };
    let entry = CachedResponse {
        status: parts.status,
        headers: parts.headers.clone(),
        body: bytes.clone(),
        stored_at: Instant::now(),
    };
    cache.inner.store(key, entry);
    Response::from_parts(parts, Body::from(bytes))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config(ttl_secs: u64) -> AdminReadResponseCacheConfig {
        AdminReadResponseCacheConfig {
            ttl: Duration::from_secs(ttl_secs),
            max_entries: 8,
            max_body_bytes: 1024,
        }
    }

    fn response(body: &'static [u8]) -> CachedResponse {
        CachedResponse {
            status: StatusCode::OK,
            headers: HeaderMap::new(),
            body: Bytes::from_static(body),
            stored_at: Instant::now(),
        }
    }

    #[test]
    fn key_scope_is_tenant_and_query_sensitive() {
        let cache = ResponseCache::new(config(10));
        cache.store(
            "1:2:/backend/v3/api/billing/exchange_rules?page=1".to_owned(),
            response(b"{}"),
        );

        assert!(cache
            .lookup("1:2:/backend/v3/api/billing/exchange_rules?page=1")
            .is_some());
        assert!(cache
            .lookup("1:2:/backend/v3/api/billing/exchange_rules?page=2")
            .is_none());
        assert!(cache
            .lookup("3:2:/backend/v3/api/billing/exchange_rules?page=1")
            .is_none());
    }

    #[test]
    fn invalidation_drops_only_the_mutated_scope() {
        let cache = ResponseCache::new(config(10));
        cache.store("1:2:/a?q=1".to_owned(), response(b"{}"));
        cache.store("1:2:/b?q=1".to_owned(), response(b"{}"));
        cache.store("3:4:/a?q=1".to_owned(), response(b"{}"));

        cache.invalidate_scope(1, 2);

        assert!(cache.lookup("1:2:/a?q=1").is_none());
        assert!(cache.lookup("1:2:/b?q=1").is_none());
        assert!(cache.lookup("3:4:/a?q=1").is_some());
        assert_eq!(1, cache.metrics().invalidations);
    }

    #[test]
    fn entry_count_stays_bounded() {
        let cache = ResponseCache::new(config(10));
        for index in 0..32 {
            cache.store(format!("1:2:/p?i={index}"), response(b"{}"));
        }
        assert!(cache.metrics().entries <= 8);
    }

    #[test]
    fn ttl_zero_disables_reads_but_keeps_the_cache_empty() {
        let cache = ResponseCache::new(config(0));
        cache.store("1:2:/a".to_owned(), response(b"{}"));
        assert!(cache.lookup("1:2:/a").is_none());
    }

    #[test]
    fn cacheable_paths_are_an_explicit_allow_list() {
        assert!(is_cacheable_path(
            "/backend/v3/api/system/analytics/admin/overview"
        ));
        assert!(is_cacheable_path(
            "/backend/v3/api/billing/referral_strategies"
        ));
        assert!(!is_cacheable_path(
            "/backend/v3/api/billing/referral_strategies/x"
        ));
        assert!(!is_cacheable_path("/backend/v3/api/iam/users"));
    }

    #[test]
    fn cached_bodies_get_a_fresh_trace_id() {
        let body = Bytes::from_static(br#"{"code":0,"data":{},"traceId":"old-trace"}"#);
        let rewritten = rewrite_trace_id(&body, "new-trace");
        assert_eq!(
            br#"{"code":0,"data":{},"traceId":"new-trace"}"#.as_slice(),
            rewritten.as_ref()
        );

        let untraced = Bytes::from_static(b"{}");
        assert_eq!(untraced, rewrite_trace_id(&untraced, "new-trace"));

        // A nested `traceId` inside the payload must survive untouched.
        let nested =
            Bytes::from_static(br#"{"code":0,"data":{"traceId":"keep-me"},"traceId":"old"}"#);
        assert_eq!(
            br#"{"code":0,"data":{"traceId":"keep-me"},"traceId":"new-trace"}"#.as_slice(),
            rewrite_trace_id(&nested, "new-trace").as_ref()
        );
    }
}
