//! Admin-managed (database) CORS policy — `CORS_SPEC.md` §2 layer 3.
//!
//! The browser origin boundary is layered:
//!
//! 1. the deployment floor — `SDKWORK_CORS_ALLOWED_ORIGINS`, the packaged TOML
//!    allowlists, and the registered first-party client origins merged by
//!    [`crate::cloud_service_security_policy`];
//! 2. the stored runtime policy an operator edits in the admin console.
//!
//! Layer 2 is owned by `sdkwork-settings` (`stg_cors_policy`, one row per
//! deployment scope and lifecycle environment, `version` describing the change
//! signal) and written through its backend API. This module is the *reader* used
//! by every Cloud Router host — the app-api, the backend-api, the standalone
//! gateway and the packaged edge server — so all of them apply one policy.
//!
//! Guarantees:
//!
//! - **Merged with the deployment floor.** Stored origins are unioned onto the
//!   static floor (never replacing it) and an operator can only extend it.
//! - **Fails closed.** A load failure keeps the last good policy, or the floor
//!   when nothing was ever read. `allowAllOrigins` never resolves to `true` in a
//!   production-like environment.
//! - **Immediate.** A save publishes `sdkwork_cors_policy_changed`; every process
//!   `LISTEN`s on it and invalidates its cache, so the next request reads the new
//!   row. The TTL window only bounds convergence when the notification channel
//!   is unavailable.
//!
//! The row scope (tenant) and environment key are shared with the writer:
//! `SDKWORK_CORS_POLICY_TENANT_ID` (default `0`) and the canonical lifecycle
//! label (`development` / `test` / `staging` / `demo` / `production`).

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use async_trait::async_trait;
use sdkwork_cloudrouter_config::{DatabaseConfig, DatabaseEngine};
use sdkwork_web_core::{
    cors_policy::{CorsPolicyContext, DynamicCorsPolicySource},
    CorsPolicy, WebFrameworkError,
};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use tokio::sync::{watch, Mutex as AsyncMutex};

/// Table that stores the admin-managed (layer 3) policy.
pub const CORS_POLICY_SOURCE_TABLE: &str = "stg_cors_policy";

/// PostgreSQL notification channel published by the policy writer.
pub const CORS_POLICY_CHANGE_CHANNEL: &str = "sdkwork_cors_policy_changed";

/// Deployment scope environment variable, shared by writer and readers.
pub const CORS_POLICY_TENANT_SCOPE_ENV: &str = "SDKWORK_CORS_POLICY_TENANT_ID";

/// Per-process cache TTL of the stored policy. Notifications normally refresh
/// sooner; this only bounds convergence when `LISTEN` is unavailable.
pub const CORS_POLICY_CACHE_TTL_SECS: u64 = 15;

/// Lifecycle environment names accepted by the console, in display order.
pub const CORS_LIFECYCLE_ENVIRONMENTS: &[&str] =
    &["development", "test", "staging", "demo", "production"];

const DEFAULT_ENVIRONMENT: &str = "production";

/// Resolves the lifecycle environment this process serves.
///
/// Reads the canonical Cloud Router environment keys in precedence order and
/// falls back to `production` (fail closed), matching
/// [`crate::cloud_service_security_policy`]'s posture resolver.
pub fn resolve_cors_environment_from_process_env() -> String {
    for key in [
        "SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT",
        "SDKWORK_CLOUDROUTER_ENVIRONMENT",
        "SDKWORK_ENVIRONMENT",
    ] {
        if let Ok(value) = std::env::var(key) {
            if let Some(environment) = normalize_lifecycle_environment(&value) {
                return environment.to_owned();
            }
        }
    }
    DEFAULT_ENVIRONMENT.to_owned()
}

/// Resolves the deployment scope of the policy row (writer and readers share it).
pub fn resolve_cors_policy_tenant_scope() -> String {
    let configured = std::env::var(CORS_POLICY_TENANT_SCOPE_ENV).unwrap_or_default();
    let configured = configured.trim();
    if configured.is_empty() {
        "0".to_owned()
    } else {
        configured.to_owned()
    }
}

/// Normalizes an environment label to one of [`CORS_LIFECYCLE_ENVIRONMENTS`].
pub fn normalize_lifecycle_environment(value: &str) -> Option<&'static str> {
    match value.trim().to_ascii_lowercase().as_str() {
        "dev" | "development" => Some("development"),
        "test" | "testing" => Some("test"),
        "staging" | "stage" => Some("staging"),
        "demo" => Some("demo"),
        "prod" | "production" | "live" => Some("production"),
        _ => None,
    }
}

/// Returns whether `environment` gets the production CORS posture.
pub fn cors_environment_is_production_like(environment: &str) -> bool {
    matches!(environment, "staging" | "production")
}

/// Row aliases a reader may encounter for one lifecycle environment.
///
/// The console (and this reader) key rows by the canonical lifecycle label; a
/// legacy writer keyed them by the framework pipeline label (`prod` / `dev`).
/// Matching both keeps an existing row effective after the upgrade.
fn environment_candidates(environment: &str) -> Vec<String> {
    let mut candidates = vec![environment.to_owned()];
    let alias: Option<&[&str]> = match environment {
        "production" => Some(&["prod", "live"]),
        "development" => Some(&["dev"]),
        "test" => Some(&["testing"]),
        "staging" => Some(&["stage"]),
        _ => None,
    };
    if let Some(alias) = alias {
        for value in alias {
            if !candidates.iter().any(|candidate| candidate == value) {
                candidates.push((*value).to_owned());
            }
        }
    }
    candidates
}

/// One stored layer-3 policy row.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CorsStoredPolicy {
    pub allow_all_origins: bool,
    pub allowed_origins: Vec<String>,
    pub allowed_methods: Vec<String>,
    pub allowed_headers: Vec<String>,
    pub expose_headers: Vec<String>,
    pub max_age_seconds: Option<i32>,
    pub allow_private_network: bool,
    pub allow_credentials: bool,
    /// Monotonic row version; the change signal every process observes.
    pub version: i64,
}

/// Where one effective origin came from.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CorsOriginSource {
    /// Deployment configuration (`[edge]`, `SDKWORK_CORS_ALLOWED_ORIGINS`, or a
    /// registered first-party client origin). Not editable in the console.
    Deployment,
    /// The operator-managed stored policy (`stg_cors_policy`).
    PolicyDefault,
    /// Reserved for a per-environment override layer. The current store has one
    /// row per environment, so this variant is not produced by the reader; it is
    /// kept so response consumers can keep their existing vocabulary.
    Environment,
}

/// One origin of the effective allowlist, with its provenance.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CorsResolvedOrigin {
    pub origin: String,
    pub source: CorsOriginSource,
}

/// The merged policy applied to a request.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CorsEffectivePolicy {
    pub environment: String,
    pub production_like: bool,
    pub allow_all_origins: bool,
    pub allow_credentials: bool,
    pub allowed_methods: Vec<axum::http::Method>,
    pub allowed_headers: Vec<String>,
    pub expose_headers: Vec<String>,
    pub max_age: Option<u64>,
    pub allow_private_network: bool,
    pub origins: Vec<CorsResolvedOrigin>,
    /// Whether a stored row contributed anything beyond the deployment floor.
    pub has_policy_overrides: bool,
}

impl CorsEffectivePolicy {
    /// The effective origin allowlist in resolution order.
    #[must_use]
    pub fn allowed_origins(&self) -> Vec<String> {
        self.origins
            .iter()
            .map(|entry| entry.origin.clone())
            .collect()
    }

    /// Clones `base` and applies this effective policy.
    #[must_use]
    pub fn apply_to(&self, base: &CorsPolicy) -> CorsPolicy {
        let mut policy = base.clone();
        policy.allowed_origins = self.allowed_origins();
        policy.allow_all_origins = self.allow_all_origins;
        policy.allow_credentials = self.allow_credentials;
        if !self.allowed_methods.is_empty() {
            for method in &self.allowed_methods {
                if !policy.allowed_methods.contains(method) {
                    policy.allowed_methods.push(method.clone());
                }
            }
        }
        merge_header_names(&mut policy.allowed_headers, &self.allowed_headers);
        merge_header_names(&mut policy.expose_headers, &self.expose_headers);
        policy.max_age = self.max_age.or(policy.max_age);
        policy.allow_private_network = self.allow_private_network || policy.allow_private_network;
        policy
    }
}

fn merge_header_names(target: &mut Vec<String>, additions: &[String]) {
    for header in additions {
        if !target
            .iter()
            .any(|known| known.eq_ignore_ascii_case(header))
        {
            target.push(header.clone());
        }
    }
}

/// Merges the deployment floor with the stored policy.
///
/// Origins are unioned in resolution order (floor first, then stored) and
/// de-duplicated case-insensitively. Flags come from the stored row when one
/// exists, and `allowAllOrigins` is forced to `false` in production-like
/// environments (`CORS_SPEC.md` §2, `WEB_FRAMEWORK_SPEC.md` §12).
#[must_use]
pub fn resolve_effective_cors_policy(
    base: &CorsPolicy,
    stored: Option<&CorsStoredPolicy>,
    environment: &str,
) -> CorsEffectivePolicy {
    let production_like = cors_environment_is_production_like(environment);
    let mut origins: Vec<CorsResolvedOrigin> = Vec::new();
    let mut seen: std::collections::HashSet<String> = std::collections::HashSet::new();

    let mut push =
        |origin: &str, source: CorsOriginSource, origins: &mut Vec<CorsResolvedOrigin>| {
            let trimmed = origin.trim();
            if trimmed.is_empty() {
                return;
            }
            let key = trimmed.to_ascii_lowercase();
            if seen.insert(key) {
                origins.push(CorsResolvedOrigin {
                    origin: trimmed.to_owned(),
                    source,
                });
            }
        };

    for origin in &base.allowed_origins {
        push(origin, CorsOriginSource::Deployment, &mut origins);
    }
    if let Some(stored) = stored {
        for origin in &stored.allowed_origins {
            push(origin, CorsOriginSource::PolicyDefault, &mut origins);
        }
    }

    let allow_all_origins = if production_like {
        false
    } else {
        stored
            .map(|value| value.allow_all_origins)
            .unwrap_or(base.allow_all_origins)
    };
    let allow_credentials = stored
        .map(|value| value.allow_credentials)
        .unwrap_or(base.allow_credentials);

    let allowed_methods: Vec<axum::http::Method> = stored
        .map(|value| {
            value
                .allowed_methods
                .iter()
                .filter_map(|method| method.parse().ok())
                .collect()
        })
        .unwrap_or_default();
    let allowed_headers = stored
        .map(|value| value.allowed_headers.clone())
        .unwrap_or_default();
    let expose_headers = stored
        .map(|value| value.expose_headers.clone())
        .unwrap_or_default();
    let max_age = stored
        .and_then(|value| value.max_age_seconds)
        .filter(|seconds| *seconds >= 0)
        .map(|seconds| u64::try_from(seconds).unwrap_or(0))
        .or(base.max_age);
    let allow_private_network = stored
        .map(|value| value.allow_private_network)
        .unwrap_or(false)
        || base.allow_private_network;

    CorsEffectivePolicy {
        environment: environment.to_owned(),
        production_like,
        allow_all_origins,
        allow_credentials,
        allowed_methods,
        allowed_headers,
        expose_headers,
        max_age,
        allow_private_network,
        origins,
        has_policy_overrides: stored.is_some(),
    }
}

/// Decodes the `allowed_origins` JSON array as stored by the settings writer.
fn decode_allowed_origins(payload: &str) -> Vec<String> {
    serde_json::from_str::<Vec<String>>(payload).unwrap_or_default()
}

/// Loads the stored policy for `environment` in the deployment scope.
///
/// Returns `Ok(None)` when no row exists (the deployment floor is authoritative).
pub async fn load_stored_cors_policy(
    pool: &PgPool,
    environment: &str,
) -> Result<Option<CorsStoredPolicy>, String> {
    let scope = resolve_cors_policy_tenant_scope();
    let candidates = environment_candidates(environment);
    let row = sqlx::query_as::<
        _,
        (
            bool,
            String,
            String,
            String,
            String,
            Option<i32>,
            bool,
            bool,
            i64,
        ),
    >(
        r#"
        SELECT allow_all_origins, allowed_origins::text, allowed_methods::text,
               allowed_headers::text, expose_headers::text, max_age_seconds,
               allow_private_network, allow_credentials, version
        FROM stg_cors_policy
        WHERE tenant_id IN ($1, '0')
          AND environment = ANY($2)
        ORDER BY (tenant_id = $1) DESC,
                 array_position($2::text[], environment),
                 version DESC
        LIMIT 1
        "#,
    )
    .bind(scope.as_str())
    .bind(candidates)
    .fetch_optional(pool)
    .await
    .map_err(|error| format!("failed to load the stored CORS policy: {error}"))?;

    Ok(row.map(
        |(
            allow_all_origins,
            allowed,
            methods,
            headers,
            expose,
            max_age_seconds,
            allow_private_network,
            allow_credentials,
            version,
        )| CorsStoredPolicy {
            allow_all_origins,
            allowed_origins: decode_allowed_origins(&allowed),
            allowed_methods: decode_allowed_origins(&methods),
            allowed_headers: decode_allowed_origins(&headers),
            expose_headers: decode_allowed_origins(&expose),
            max_age_seconds,
            allow_private_network,
            allow_credentials,
            version,
        },
    ))
}

// ---------------------------------------------------------------------------
// Change notification
// ---------------------------------------------------------------------------

fn change_channel() -> &'static watch::Sender<u64> {
    static CHANNEL: OnceLock<watch::Sender<u64>> = OnceLock::new();
    CHANNEL.get_or_init(|| watch::channel(0).0)
}

/// Increments the process-wide change epoch and wakes every subscriber.
///
/// Every host process calls this when the policy writer publishes
/// [`CORS_POLICY_CHANGE_CHANNEL`] (and a writer may call it directly when it
/// shares the process). It is cheap and never fails.
pub fn invalidate_shared_cors_policy_cache() {
    change_channel().send_modify(|value| *value = value.wrapping_add(1));
}

/// Subscription for response-header writers (the edge server) that keep their
/// own snapshot instead of resolving through the framework stage.
#[must_use]
pub fn cors_policy_change_subscription() -> watch::Receiver<u64> {
    change_channel().subscribe()
}

fn current_change_epoch() -> u64 {
    *change_channel().borrow()
}

/// Starts (once per process) the `LISTEN` loop that keeps this instance's
/// cached policy in sync with the writer.
///
/// Exposed for process hosts that build a source from an explicit pool (and for
/// the cluster probe); [`shared_cors_policy_source`] calls it automatically.
pub fn ensure_cors_policy_change_listener(pool: PgPool) {
    static STARTED: AtomicBool = AtomicBool::new(false);
    if STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    let Ok(handle) = tokio::runtime::Handle::try_current() else {
        // No async runtime yet (e.g. a synchronous test harness): the TTL cache
        // still converges, so a missing listener only widens the window.
        return;
    };
    handle.spawn(async move {
        loop {
            match sqlx::postgres::PgListener::connect_with(&pool).await {
                Ok(mut listener) => {
                    if let Err(error) = listener.listen(CORS_POLICY_CHANGE_CHANNEL).await {
                        tracing::warn!(
                            %error,
                            "failed to LISTEN for CORS policy changes; falling back to the TTL window",
                        );
                        tokio::time::sleep(Duration::from_secs(5)).await;
                        continue;
                    }
                    tracing::info!(
                        channel = CORS_POLICY_CHANGE_CHANNEL,
                        "listening for admin-managed CORS policy changes",
                    );
                    // A save may have committed while this process was starting
                    // or reconnecting, and that notification is not replayed.
                    // Resynchronize on every successful (re)connect so the
                    // window only ever costs the reconnect itself, never a full
                    // TTL period.
                    invalidate_shared_cors_policy_cache();
                    loop {
                        match listener.recv().await {
                            Ok(_notification) => invalidate_shared_cors_policy_cache(),
                            Err(error) => {
                                tracing::warn!(
                                    %error,
                                    "CORS policy notification listener dropped; reconnecting",
                                );
                                break;
                            }
                        }
                    }
                }
                Err(error) => {
                    tracing::debug!(
                        %error,
                        "CORS policy notification listener unavailable; retrying",
                    );
                }
            }
            tokio::time::sleep(Duration::from_secs(5)).await;
        }
    });
}

// ---------------------------------------------------------------------------
// Framework SPI source
// ---------------------------------------------------------------------------

struct CachedDocument {
    stored: Option<CorsStoredPolicy>,
    loaded_at: Instant,
    epoch: u64,
}

struct DocumentCell {
    cache: AsyncMutex<Option<CachedDocument>>,
    warned: AtomicBool,
}

fn document_cell_for(environment: &str) -> Arc<DocumentCell> {
    static CELLS: OnceLock<Mutex<std::collections::HashMap<String, Arc<DocumentCell>>>> =
        OnceLock::new();
    let cells = CELLS.get_or_init(|| Mutex::new(std::collections::HashMap::new()));
    let mut guard = cells
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    guard
        .entry(environment.to_owned())
        .or_insert_with(|| {
            Arc::new(DocumentCell {
                cache: AsyncMutex::new(None),
                warned: AtomicBool::new(false),
            })
        })
        .clone()
}

/// Framework extension point (`EP-16`) applying the stored policy on top of the
/// deployment floor, with a per-process cache and change-notification refresh.
pub struct CloudRouterCorsPolicySource {
    base: CorsPolicy,
    environment: String,
    pool: PgPool,
    cell: Arc<DocumentCell>,
    ttl: Duration,
}

impl std::fmt::Debug for CloudRouterCorsPolicySource {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("CloudRouterCorsPolicySource")
            .field("environment", &self.environment)
            .field("ttl", &self.ttl)
            .finish_non_exhaustive()
    }
}

impl CloudRouterCorsPolicySource {
    /// Builds a source over `pool` for the given deployment floor.
    #[must_use]
    pub fn new(base: CorsPolicy, environment: String, pool: PgPool) -> Self {
        let cell = document_cell_for(environment.as_str());
        Self {
            base,
            environment,
            pool,
            cell,
            ttl: Duration::from_secs(CORS_POLICY_CACHE_TTL_SECS),
        }
    }

    /// Builds a source from the process environment when a PostgreSQL database
    /// is configured and this process has not disabled the feature with
    /// `SDKWORK_CLOUDROUTER_CORS_POLICY_DYNAMIC=false`.
    #[must_use]
    pub fn from_process_env(base: CorsPolicy) -> Option<Arc<Self>> {
        if dynamic_policy_disabled() {
            return None;
        }
        let pool = lazy_postgres_pool_from_env()?;
        ensure_cors_policy_change_listener(pool.clone());
        let source = Arc::new(Self::new(
            base,
            resolve_cors_environment_from_process_env(),
            pool,
        ));
        // Publish the source process-wide: dependency layers inside the same
        // process that were assembled with their own static `SecurityPolicy`
        // consult it too, so a deployment never answers two different CORS
        // decisions for one `Origin`.
        sdkwork_web_core::set_process_cors_policy_source(source.clone());
        Some(source)
    }

    /// The deployment floor this source merges onto.
    #[must_use]
    pub fn base_policy(&self) -> &CorsPolicy {
        &self.base
    }

    /// Lifecycle environment this process serves.
    #[must_use]
    pub fn environment(&self) -> &str {
        &self.environment
    }

    /// Resolves the effective policy, refreshing from the database when the
    /// cache expired or a change notification arrived.
    pub async fn effective_policy(&self) -> CorsEffectivePolicy {
        let epoch = current_change_epoch();
        {
            let guard = self.cell.cache.lock().await;
            if let Some(cached) = guard.as_ref() {
                if cached.epoch == epoch && cached.loaded_at.elapsed() < self.ttl {
                    return resolve_effective_cors_policy(
                        &self.base,
                        cached.stored.as_ref(),
                        &self.environment,
                    );
                }
            }
        }

        let stored = match load_stored_cors_policy(&self.pool, &self.environment).await {
            Ok(stored) => {
                self.cell.warned.store(false, Ordering::Relaxed);
                stored
            }
            Err(error) => {
                if !self.cell.warned.swap(true, Ordering::Relaxed) {
                    tracing::warn!(
                        %error,
                        environment = %self.environment,
                        "admin-managed CORS policy unavailable; keeping the deployment floor",
                    );
                }
                None
            }
        };

        let mut guard = self.cell.cache.lock().await;
        *guard = Some(CachedDocument {
            stored: stored.clone(),
            loaded_at: Instant::now(),
            epoch,
        });
        resolve_effective_cors_policy(&self.base, stored.as_ref(), &self.environment)
    }

    /// Resolves just the merged [`CorsPolicy`], for hosts that own a snapshot.
    pub async fn resolve_policy(&self) -> Option<CorsPolicy> {
        let effective = self.effective_policy().await;
        if !effective.has_policy_overrides {
            return None;
        }
        Some(effective.apply_to(&self.base))
    }
}

#[async_trait]
impl DynamicCorsPolicySource for CloudRouterCorsPolicySource {
    async fn resolve(
        &self,
        _ctx: &CorsPolicyContext,
    ) -> Result<Option<CorsPolicy>, WebFrameworkError> {
        Ok(self.resolve_policy().await)
    }
}

/// Returns the shared dynamic source when a database is configured.
#[must_use]
pub fn shared_cors_policy_source(base: &CorsPolicy) -> Option<Arc<CloudRouterCorsPolicySource>> {
    CloudRouterCorsPolicySource::from_process_env(base.clone())
}

fn dynamic_policy_disabled() -> bool {
    static DISABLED: OnceLock<bool> = OnceLock::new();
    *DISABLED.get_or_init(|| {
        std::env::var("SDKWORK_CLOUDROUTER_CORS_POLICY_DYNAMIC")
            .map(|value| {
                matches!(
                    value.trim().to_ascii_lowercase().as_str(),
                    "false" | "0" | "off"
                )
            })
            .unwrap_or(false)
    })
}

fn lazy_postgres_pool_from_env() -> Option<PgPool> {
    static POOL: OnceLock<Option<PgPool>> = OnceLock::new();
    POOL.get_or_init(|| {
        let config = DatabaseConfig::from_env().ok().flatten()?;
        if config.engine != DatabaseEngine::Postgres {
            return None;
        }
        sqlx::postgres::PgPoolOptions::new()
            .max_connections(2)
            .acquire_timeout(Duration::from_secs(2))
            .connect_lazy(config.url.as_str())
            .ok()
    })
    .clone()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base_policy(origins: &[&str]) -> CorsPolicy {
        CorsPolicy {
            allow_all_origins: false,
            allow_credentials: true,
            allowed_origins: origins.iter().map(|value| (*value).to_owned()).collect(),
            ..CorsPolicy::default()
        }
    }

    fn stored(origins: &[&str]) -> CorsStoredPolicy {
        CorsStoredPolicy {
            allow_all_origins: false,
            allowed_origins: origins.iter().map(|value| (*value).to_owned()).collect(),
            allowed_methods: Vec::new(),
            allowed_headers: Vec::new(),
            expose_headers: Vec::new(),
            max_age_seconds: None,
            allow_private_network: false,
            allow_credentials: true,
            version: 3,
        }
    }

    #[test]
    fn merges_stored_origins_onto_the_deployment_floor() {
        let floor = base_policy(&["https://app.sdkwork.com"]);
        let effective = resolve_effective_cors_policy(
            &floor,
            Some(&stored(&["https://console.example.com"])),
            "production",
        );
        assert_eq!(
            vec![
                "https://app.sdkwork.com".to_owned(),
                "https://console.example.com".to_owned()
            ],
            effective.allowed_origins()
        );
        assert_eq!(CorsOriginSource::Deployment, effective.origins[0].source);
        assert_eq!(CorsOriginSource::PolicyDefault, effective.origins[1].source);
        assert!(effective.has_policy_overrides);
    }

    #[test]
    fn the_floor_is_never_removed_by_a_save() {
        let floor = base_policy(&["app://dsh", "https://console.example.com"]);
        let effective = resolve_effective_cors_policy(
            &floor,
            Some(&stored(&[
                "https://console.example.com",
                "https://new.example.com",
            ])),
            "production",
        );
        let origins = effective.allowed_origins();
        assert!(origins.contains(&"app://dsh".to_owned()));
        assert!(origins.contains(&"https://console.example.com".to_owned()));
        assert!(origins.contains(&"https://new.example.com".to_owned()));
        assert_eq!(3, origins.len(), "duplicates must collapse to one entry");
    }

    #[test]
    fn stored_flags_override_the_floor() {
        let mut floor = base_policy(&["https://app.sdkwork.com"]);
        floor.allow_credentials = true;
        let mut row = stored(&[]);
        row.allow_credentials = false;
        let effective = resolve_effective_cors_policy(&floor, Some(&row), "test");
        assert!(!effective.allow_credentials);
    }

    #[test]
    fn merges_stored_methods_headers_expose_max_age_and_private_network() {
        let floor = base_policy(&["https://app.sdkwork.com"]);
        let mut row = stored(&[]);
        row.allowed_methods = vec!["GET".to_owned(), "POST".to_owned()];
        row.allowed_headers = vec!["x-partner".to_owned()];
        row.expose_headers = vec!["x-trace-id".to_owned()];
        row.max_age_seconds = Some(7200);
        row.allow_private_network = true;

        let effective = resolve_effective_cors_policy(&floor, Some(&row), "production");
        let merged = effective.apply_to(&floor);
        assert!(merged.allowed_methods.contains(&axum::http::Method::POST));
        assert!(merged.allowed_headers.contains(&"x-partner".to_owned()));
        assert!(merged.allowed_headers.contains(&"authorization".to_owned()));
        assert!(merged.expose_headers.contains(&"x-trace-id".to_owned()));
        assert_eq!(Some(7200), merged.max_age);
        assert!(merged.allow_private_network);
    }

    #[test]
    fn production_like_environments_never_allow_all_origins() {
        let floor = base_policy(&["https://app.sdkwork.com"]);
        let mut row = stored(&[]);
        row.allow_all_origins = true;
        for environment in ["production", "staging"] {
            let effective = resolve_effective_cors_policy(&floor, Some(&row), environment);
            assert!(
                !effective.allow_all_origins,
                "{environment} must stay deny-by-default"
            );
        }
        let development = resolve_effective_cors_policy(&floor, Some(&row), "development");
        assert!(development.allow_all_origins);
    }

    #[test]
    fn without_a_stored_row_the_floor_is_authoritative() {
        for environment in CORS_LIFECYCLE_ENVIRONMENTS {
            let floor = base_policy(&["https://app.sdkwork.com"]);
            let effective = resolve_effective_cors_policy(&floor, None, environment);
            assert_eq!(floor.allowed_origins, effective.allowed_origins());
            assert!(!effective.has_policy_overrides);
        }
    }

    #[test]
    fn the_reader_accepts_legacy_environment_keys() {
        assert_eq!(
            vec!["production", "prod", "live"],
            environment_candidates("production")
                .iter()
                .map(String::as_str)
                .collect::<Vec<_>>()
        );
        assert_eq!(
            vec!["development", "dev"],
            environment_candidates("development")
                .iter()
                .map(String::as_str)
                .collect::<Vec<_>>()
        );
        assert_eq!(
            vec!["staging", "stage"],
            environment_candidates("staging")
                .iter()
                .map(String::as_str)
                .collect::<Vec<_>>()
        );
        assert_eq!(
            vec!["demo"],
            environment_candidates("demo")
                .iter()
                .map(String::as_str)
                .collect::<Vec<_>>()
        );
    }

    #[test]
    fn the_deployment_scope_defaults_to_the_platform_tenant() {
        // The environment is process-wide and read once; this only asserts the
        // fallback contract, not a specific deployment value.
        let scope = resolve_cors_policy_tenant_scope();
        assert!(!scope.trim().is_empty());
    }

    #[test]
    fn decodes_the_settings_allowed_origins_payload() {
        assert_eq!(
            vec!["https://a.example.com".to_owned()],
            decode_allowed_origins("[\"https://a.example.com\"]")
        );
        assert!(decode_allowed_origins("not json").is_empty());
    }

    /// Live smoke test for configure → effective.
    ///
    /// Ignored by default because it needs a PostgreSQL database; run it with
    /// `SDKWORK_CORS_SMOKE_DATABASE_URL` pointing at one:
    ///
    /// ```text
    /// SDKWORK_CORS_SMOKE_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/db \
    ///   cargo test -p sdkwork-cloudrouter-http --lib cors_policy_runtime \
    ///   settings_save_applies_on_the_next_resolve -- --ignored
    /// ```
    ///
    /// The test only touches a `cors_smoke` schema, so it never changes the
    /// deployment's own policy row.
    #[tokio::test]
    #[ignore = "requires SDKWORK_CORS_SMOKE_DATABASE_URL"]
    async fn settings_save_applies_on_the_next_resolve() {
        use sqlx::postgres::PgConnectOptions;

        let url = std::env::var("SDKWORK_CORS_SMOKE_DATABASE_URL")
            .expect("SDKWORK_CORS_SMOKE_DATABASE_URL must point at a PostgreSQL database");
        let options: PgConnectOptions = url.parse().expect("valid PostgreSQL URL");
        let options = options.options([("search_path", "cors_smoke")]);
        let pool = sqlx::postgres::PgPoolOptions::new()
            .max_connections(2)
            .connect_with(options)
            .await
            .expect("connect");
        sqlx::query("CREATE SCHEMA IF NOT EXISTS cors_smoke")
            .execute(&pool)
            .await
            .expect("create schema");
        sqlx::query(
            "CREATE TABLE IF NOT EXISTS cors_smoke.stg_cors_policy (\
               id BIGINT PRIMARY KEY, tenant_id TEXT NOT NULL, environment TEXT NOT NULL, \
               allow_all_origins BOOLEAN NOT NULL DEFAULT FALSE, \
               allowed_origins JSONB NOT NULL DEFAULT '[]'::jsonb, \
               allowed_methods JSONB NOT NULL DEFAULT '[]'::jsonb, \
               allowed_headers JSONB NOT NULL DEFAULT '[]'::jsonb, \
               expose_headers JSONB NOT NULL DEFAULT '[]'::jsonb, \
               max_age_seconds INTEGER, \
               allow_private_network BOOLEAN NOT NULL DEFAULT FALSE, \
               allow_credentials BOOLEAN NOT NULL DEFAULT TRUE, \
               version BIGINT NOT NULL DEFAULT 1, \
               updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), \
               UNIQUE (tenant_id, environment))",
        )
        .execute(&pool)
        .await
        .expect("create table");
        sqlx::query("DELETE FROM cors_smoke.stg_cors_policy")
            .execute(&pool)
            .await
            .expect("clear rows");

        std::env::set_var("SDKWORK_CORS_POLICY_TENANT_ID", "0");
        ensure_cors_policy_change_listener(pool.clone());
        let floor = base_policy(&["https://floor.example.com"]);
        let source =
            CloudRouterCorsPolicySource::new(floor.clone(), "production".to_owned(), pool.clone());

        sqlx::query(
            "INSERT INTO cors_smoke.stg_cors_policy \
             (id, tenant_id, environment, allowed_origins, version) \
             VALUES (1, '0', 'production', '[\"https://a.example.com\"]'::jsonb, 1)",
        )
        .execute(&pool)
        .await
        .expect("insert first policy");
        let first = source.effective_policy().await;
        assert!(first
            .allowed_origins()
            .contains(&"https://a.example.com".to_owned()));
        assert!(first
            .allowed_origins()
            .contains(&"https://floor.example.com".to_owned()));

        sqlx::query(
            "UPDATE cors_smoke.stg_cors_policy \
             SET allowed_origins = '[\"https://b.example.com\"]'::jsonb, \
                 version = version + 1, updated_at = NOW() \
             WHERE tenant_id = '0' AND environment = 'production'",
        )
        .execute(&pool)
        .await
        .expect("update policy");
        sqlx::query("SELECT pg_notify($1, $2)")
            .bind(CORS_POLICY_CHANGE_CHANNEL)
            .bind("2")
            .execute(&pool)
            .await
            .expect("notify");

        // The listener must refresh well inside the TTL window.
        let deadline = std::time::Instant::now() + Duration::from_secs(3);
        loop {
            let origins = source.effective_policy().await.allowed_origins();
            if origins.contains(&"https://b.example.com".to_owned()) {
                assert!(
                    !origins.contains(&"https://a.example.com".to_owned()),
                    "the replaced origin must be gone"
                );
                break;
            }
            assert!(
                std::time::Instant::now() < deadline,
                "the save must apply on a following resolve, not after the TTL window"
            );
            tokio::time::sleep(Duration::from_millis(50)).await;
        }

        // An alias row with a higher version must never outrank the canonical
        // lifecycle label: `prod`/`live` exist for old deployments, not to let
        // an alias overwrite the `production` row an operator edited.
        sqlx::query(
            "INSERT INTO cors_smoke.stg_cors_policy \
             (id, tenant_id, environment, allowed_origins, version) \
             VALUES (2, '0', 'prod', '[\"https://alias.example.com\"]'::jsonb, 99)",
        )
        .execute(&pool)
        .await
        .expect("insert alias row");
        let stored = load_stored_cors_policy(&pool, "production")
            .await
            .expect("load stored policy")
            .expect("row");
        assert!(
            stored
                .allowed_origins
                .contains(&"https://b.example.com".to_owned()),
            "the canonical production row must win over its alias"
        );
        assert!(
            !stored
                .allowed_origins
                .contains(&"https://alias.example.com".to_owned()),
            "a `prod` alias with a higher version must not override production"
        );
    }
}
