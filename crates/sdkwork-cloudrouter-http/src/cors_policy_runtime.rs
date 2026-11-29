//! Admin-managed (database) CORS policy.
//!
//! The platform CORS authority is layered (`../sdkwork-specs/CORS_SPEC.md` §2):
//!
//! 1. the deployment floor — `SDKWORK_CORS_ALLOWED_ORIGINS`, the packaged TOML
//!    allowlists, and the registered first-party client origins merged by
//!    [`crate::cloud_service_security_policy`];
//! 2. the policy defaults stored by the admin console, which apply to every
//!    lifecycle environment;
//! 3. the per-environment override.
//!
//! Layers merge by union for origins and by "most specific explicit value
//! wins" for the two flags, so an environment inherits the defaults unless it
//! declares its own value. The effective policy is what the web framework's
//! Cors stage and every response header writer apply; the deployment floor can
//! never be removed from the console, only extended.
//!
//! The document is stored as a single platform-scope row in
//! `ops_config_snapshot`. The runtime read path is cached for
//! [`CORS_POLICY_CACHE_TTL_SECS`] seconds per process and failures keep the last
//! good document (or the deployment floor when none was ever read). CORS never
//! fails open.

use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use async_trait::async_trait;
use sdkwork_cloudrouter_config::{DatabaseConfig, DatabaseEngine};
use sdkwork_web_core::{
    cors_policy::{CorsPolicyContext, DynamicCorsPolicySource},
    CorsPolicy, WebFrameworkError,
};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;

/// `ops_config_snapshot.source_table` of the platform CORS document.
pub const CORS_POLICY_SOURCE_TABLE: &str = "system_cors_settings";
/// `ops_config_snapshot.config_scope` of the platform CORS document.
pub const CORS_POLICY_CONFIG_SCOPE: i32 = 70;
/// `ops_config_snapshot.config_type` / `ops_audit_log.target_type`.
pub const CORS_POLICY_CONFIG_TYPE: i32 = 85;

/// Per-process cache TTL of the stored document.
pub const CORS_POLICY_CACHE_TTL_SECS: u64 = 15;
/// Maximum number of origins one layer may declare.
pub const CORS_POLICY_MAX_ORIGINS: usize = 512;
/// Maximum length of one origin entry.
pub const CORS_POLICY_MAX_ORIGIN_LENGTH: usize = 2048;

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

/// Normalizes an environment label to one of [`CORS_LIFECYCLE_ENVIRONMENTS`].
pub fn normalize_lifecycle_environment(value: &str) -> Option<&'static str> {
    match value.trim().to_ascii_lowercase().as_str() {
        "dev" | "development" => Some("development"),
        "test" | "testing" => Some("test"),
        "staging" | "stage" => Some("staging"),
        "demo" => Some("demo"),
        "prod" | "production" => Some("production"),
        _ => None,
    }
}

/// Returns whether `environment` gets the production CORS posture.
pub fn cors_environment_is_production_like(environment: &str) -> bool {
    matches!(environment, "staging" | "production")
}

/// One editable layer of the stored document.
///
/// `None` flags mean "inherit the next layer"; an explicit value overrides it.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CorsLayerSettings {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub allow_all_origins: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub allow_credentials: Option<bool>,
    #[serde(default)]
    pub allowed_origins: Vec<String>,
}

/// The stored platform CORS document.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CorsPolicyDocument {
    #[serde(default = "initial_document_version")]
    pub version: i64,
    #[serde(default)]
    pub defaults: CorsLayerSettings,
    #[serde(default)]
    pub environments: std::collections::BTreeMap<String, CorsLayerSettings>,
}

fn initial_document_version() -> i64 {
    1
}

impl Default for CorsPolicyDocument {
    fn default() -> Self {
        Self {
            version: 0,
            defaults: CorsLayerSettings::default(),
            environments: std::collections::BTreeMap::new(),
        }
    }
}

impl CorsPolicyDocument {
    /// Returns the override for `environment`, if one is declared.
    #[must_use]
    pub fn environment_override(&self, environment: &str) -> Option<&CorsLayerSettings> {
        self.environments.get(environment)
    }
}

/// Where one effective origin came from.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CorsOriginSource {
    /// Deployment configuration (`[edge]`, `SDKWORK_CORS_ALLOWED_ORIGINS`, or a
    /// registered first-party client origin). Not editable in the console.
    Deployment,
    /// The console-managed policy defaults (all environments).
    PolicyDefault,
    /// The console-managed override of one lifecycle environment.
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
    pub origins: Vec<CorsResolvedOrigin>,
    /// Whether a stored document contributed anything beyond the deployment floor.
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
        policy
    }
}

/// Merges the deployment floor with the stored document for `environment`.
#[must_use]
pub fn resolve_effective_cors_policy(
    base: &CorsPolicy,
    document: Option<&CorsPolicyDocument>,
    environment: &str,
) -> CorsEffectivePolicy {
    let production_like = cors_environment_is_production_like(environment);
    let mut origins: Vec<CorsResolvedOrigin> = Vec::new();
    let mut push = |origin: &str, source: CorsOriginSource| {
        let origin = origin.trim();
        if origin.is_empty() {
            return;
        }
        if origins.iter().any(|entry| entry.origin == origin) {
            return;
        }
        origins.push(CorsResolvedOrigin {
            origin: origin.to_owned(),
            source,
        });
    };

    for origin in &base.allowed_origins {
        push(origin, CorsOriginSource::Deployment);
    }

    let mut has_policy_overrides = false;
    let defaults = document.map(|document| &document.defaults);
    let environment_override =
        document.and_then(|document| document.environment_override(environment));

    if let Some(defaults) = defaults {
        for origin in &defaults.allowed_origins {
            push(origin, CorsOriginSource::PolicyDefault);
            has_policy_overrides = true;
        }
    }
    if let Some(override_layer) = environment_override {
        for origin in &override_layer.allowed_origins {
            push(origin, CorsOriginSource::Environment);
            has_policy_overrides = true;
        }
    }

    let mut allow_all_origins = base.allow_all_origins;
    let mut allow_credentials = base.allow_credentials;
    if let Some(defaults) = defaults {
        allow_all_origins = defaults.allow_all_origins.unwrap_or(allow_all_origins);
        allow_credentials = defaults.allow_credentials.unwrap_or(allow_credentials);
        has_policy_overrides |=
            defaults.allow_all_origins.is_some() || defaults.allow_credentials.is_some();
    }
    if let Some(override_layer) = environment_override {
        allow_all_origins = override_layer
            .allow_all_origins
            .unwrap_or(allow_all_origins);
        allow_credentials = override_layer
            .allow_credentials
            .unwrap_or(allow_credentials);
        has_policy_overrides |= override_layer.allow_all_origins.is_some()
            || override_layer.allow_credentials.is_some();
    }
    if production_like {
        // `CORS_SPEC.md` §2 / `WEB_FRAMEWORK_SPEC.md` §12: production never
        // honors a wildcard posture, however it was configured.
        allow_all_origins = false;
    }

    CorsEffectivePolicy {
        environment: environment.to_owned(),
        production_like,
        allow_all_origins,
        allow_credentials,
        origins,
        has_policy_overrides,
    }
}

/// Validates and normalizes one editable layer.
///
/// Origins are normalized to `scheme://host[:port]` (lowercase), de-duplicated
/// in declaration order, and capped. Host wildcards (`https://*.example.com`,
/// `https://**.example.com`) are accepted through the shared
/// [`sdkwork_web_core::cors_wildcard`] grammar; every other `*` is rejected.
pub fn normalize_cors_layer_settings(
    layer: CorsLayerSettings,
    production_like: bool,
) -> Result<CorsLayerSettings, String> {
    if production_like && layer.allow_all_origins == Some(true) {
        return Err(
            "allowAllOrigins is not permitted in a production-like environment; declare exact origins or host wildcards"
                .to_owned(),
        );
    }
    if layer.allowed_origins.len() > CORS_POLICY_MAX_ORIGINS {
        return Err(format!(
            "allowedOrigins must contain at most {CORS_POLICY_MAX_ORIGINS} entries"
        ));
    }
    let mut normalized: Vec<String> = Vec::with_capacity(layer.allowed_origins.len());
    for origin in layer.allowed_origins {
        let origin = normalize_cors_origin(origin.trim())?;
        if !normalized.iter().any(|known| known == &origin) {
            normalized.push(origin);
        }
    }
    Ok(CorsLayerSettings {
        allow_all_origins: layer.allow_all_origins,
        allow_credentials: layer.allow_credentials,
        allowed_origins: normalized,
    })
}

/// Normalizes one origin entry or returns a diagnosable reason.
pub fn normalize_cors_origin(origin: &str) -> Result<String, String> {
    if origin.is_empty() {
        return Err("an allowed origin must be non-empty".to_owned());
    }
    if origin.len() > CORS_POLICY_MAX_ORIGIN_LENGTH {
        return Err(format!(
            "allowed origin `{origin}` exceeds {CORS_POLICY_MAX_ORIGIN_LENGTH} characters"
        ));
    }
    if origin.chars().any(char::is_whitespace) || origin.chars().any(char::is_control) {
        return Err(format!(
            "allowed origin `{origin}` must not contain whitespace or control characters"
        ));
    }
    if sdkwork_web_core::cors_wildcard::is_host_wildcard_origin_pattern(origin) {
        sdkwork_web_core::cors_wildcard::validate_host_wildcard_origin_pattern(origin)?;
        return Ok(origin.to_owned());
    }
    if origin.contains('*') {
        return Err(format!(
            "allowed origin `{origin}` is not a supported host wildcard; use https://*.example.com or https://**.example.com"
        ));
    }
    let parsed = url::Url::parse(origin)
        .map_err(|error| format!("allowed origin `{origin}` is not a valid URL: {error}"))?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err(format!(
            "allowed origin `{origin}` must use the http or https scheme"
        ));
    }
    if parsed.username() != "" || parsed.password().is_some() {
        return Err(format!(
            "allowed origin `{origin}` must not carry credentials"
        ));
    }
    if parsed.host_str().is_none() || parsed.host_str() == Some("") {
        return Err(format!("allowed origin `{origin}` must include a host"));
    }
    if !matches!(parsed.path(), "" | "/") || parsed.query().is_some() || parsed.fragment().is_some()
    {
        return Err(format!(
            "allowed origin `{origin}` must not carry a path, query or fragment"
        ));
    }
    let host = parsed
        .host_str()
        .expect("host validated above")
        .to_ascii_lowercase();
    let mut normalized = format!("{}://{}", parsed.scheme(), host);
    if let Some(port) = parsed.port() {
        normalized.push(':');
        normalized.push_str(port.to_string().as_str());
    }
    Ok(normalized)
}

/// Decodes a stored payload, returning `None` for an unreadable document so the
/// runtime keeps its last good policy instead of failing open.
#[must_use]
pub fn decode_cors_policy_document(payload: &str) -> Option<CorsPolicyDocument> {
    serde_json::from_str::<CorsPolicyDocument>(payload).ok()
}

/// Loads the latest platform-scope CORS document.
pub async fn load_platform_cors_policy_document(
    pool: &PgPool,
) -> Result<Option<CorsPolicyDocument>, String> {
    let payload = sqlx::query_scalar::<_, String>(
        r#"
        SELECT COALESCE(config_payload::text, '')
        FROM ops_config_snapshot
        WHERE status = 1
          AND source_table = $1
          AND config_scope = $2
          AND config_type = $3
        ORDER BY published_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
        LIMIT 1
        "#,
    )
    .bind(CORS_POLICY_SOURCE_TABLE)
    .bind(CORS_POLICY_CONFIG_SCOPE)
    .bind(CORS_POLICY_CONFIG_TYPE)
    .fetch_optional(pool)
    .await
    .map_err(|error| format!("failed to load the platform CORS policy document: {error}"))?;

    Ok(payload
        .as_deref()
        .filter(|value| !value.trim().is_empty())
        .and_then(decode_cors_policy_document))
}

struct CachedDocument {
    document: Option<CorsPolicyDocument>,
    loaded_at: std::time::Instant,
}

/// Process-wide document cache cell for one lifecycle environment.
///
/// Every layer (edge, app-api, backend-api, standalone gateway) owns its own
/// deployment floor, so they must not share a resolved policy. They *do* share
/// this cell: one indexed point read per environment per TTL window, and one
/// invalidation point after an admin save in this process.
struct DocumentCell {
    cache: Mutex<Option<CachedDocument>>,
}

fn document_cell_for(environment: &str) -> std::sync::Arc<DocumentCell> {
    static CELLS: OnceLock<Mutex<std::collections::HashMap<String, std::sync::Arc<DocumentCell>>>> =
        OnceLock::new();
    let cells = CELLS.get_or_init(|| Mutex::new(std::collections::HashMap::new()));
    let mut guard = cells
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    guard
        .entry(environment.to_owned())
        .or_insert_with(|| {
            std::sync::Arc::new(DocumentCell {
                cache: Mutex::new(None),
            })
        })
        .clone()
}

/// Framework extension point (`EP-16`) applying the stored document on top of
/// the deployment floor, with a per-process TTL cache.
pub struct CloudRouterCorsPolicySource {
    base: CorsPolicy,
    environment: String,
    pool: PgPool,
    cell: std::sync::Arc<DocumentCell>,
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
    pub fn from_process_env(base: CorsPolicy) -> Option<std::sync::Arc<Self>> {
        if dynamic_policy_disabled() {
            return None;
        }
        let pool = lazy_postgres_pool_from_env()?;
        Some(std::sync::Arc::new(Self::new(
            base,
            resolve_cors_environment_from_process_env(),
            pool,
        )))
    }

    /// The deployment floor this source merges onto.
    #[must_use]
    pub fn base_policy(&self) -> &CorsPolicy {
        &self.base
    }

    /// The lifecycle environment this source resolves overrides for.
    #[must_use]
    pub fn environment(&self) -> &str {
        &self.environment
    }

    /// Drops the cached document (called after an admin save in this process).
    pub fn invalidate(&self) {
        if let Ok(mut guard) = self.cell.cache.lock() {
            *guard = None;
        }
    }

    /// Resolves the effective policy (cached).
    pub async fn effective_policy(&self) -> CorsEffectivePolicy {
        let cached = self.cell.cache.lock().ok().and_then(|guard| {
            guard
                .as_ref()
                .map(|entry| (entry.loaded_at, entry.document.clone()))
        });
        let document = match cached {
            Some((loaded_at, document)) if loaded_at.elapsed() < self.ttl => document,
            _ => {
                let loaded = match load_platform_cors_policy_document(&self.pool).await {
                    Ok(document) => document,
                    Err(error) => {
                        tracing::warn!(
                            target: "sdkwork.cloudrouter.http",
                            %error,
                            "platform CORS policy document is unavailable; keeping the deployment floor"
                        );
                        // Negative-cache the outage for one TTL window so a
                        // database problem cannot add a connect timeout to
                        // every request.
                        if let Ok(mut guard) = self.cell.cache.lock() {
                            *guard = Some(CachedDocument {
                                document: None,
                                loaded_at: std::time::Instant::now(),
                            });
                        }
                        return resolve_effective_cors_policy(&self.base, None, &self.environment);
                    }
                };
                if let Ok(mut guard) = self.cell.cache.lock() {
                    *guard = Some(CachedDocument {
                        document: loaded.clone(),
                        loaded_at: std::time::Instant::now(),
                    });
                }
                loaded
            }
        };
        resolve_effective_cors_policy(&self.base, document.as_ref(), &self.environment)
    }

    /// Returns a policy ready for the framework, or `None` when the stored
    /// document adds nothing (the framework then keeps its zero-copy static
    /// policy).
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
        // A store outage or a malformed document keeps the deployment floor:
        // this source never turns a database problem into an allow-all policy.
        Ok(self.resolve_policy().await)
    }
}

fn dynamic_policy_disabled() -> bool {
    std::env::var("SDKWORK_CLOUDROUTER_CORS_POLICY_DYNAMIC")
        .ok()
        .map(|value| {
            matches!(
                value.trim().to_ascii_lowercase().as_str(),
                "0" | "false" | "off" | "no"
            )
        })
        .unwrap_or(false)
}

/// Builds a source for `base` when this process has a PostgreSQL database and
/// the overlay has not been disabled.
///
/// Every call returns a fresh (cheap) source: each layer keeps its own deployment
/// floor while sharing the per-environment document cache cell, so an edge
/// policy that adds a portal origin can never become another layer's floor.
///
/// `None` means the process serves the static floor only (no database, or
/// `SDKWORK_CLOUDROUTER_CORS_POLICY_DYNAMIC=false`).
#[must_use]
pub fn shared_cors_policy_source(
    base: &CorsPolicy,
) -> Option<std::sync::Arc<CloudRouterCorsPolicySource>> {
    CloudRouterCorsPolicySource::from_process_env(base.clone())
}

/// Drops the process-wide document cache for the running environment.
///
/// Called by the admin save handler after the new snapshot is committed, so every
/// layer in this process re-reads it without waiting for the TTL window.
pub fn invalidate_shared_cors_policy_cache() {
    let environment = resolve_cors_environment_from_process_env();
    let cell = document_cell_for(environment.as_str());
    let mut guard = match cell.cache.lock() {
        Ok(guard) => guard,
        Err(poisoned) => poisoned.into_inner(),
    };
    *guard = None;
}

fn lazy_postgres_pool_from_env() -> Option<PgPool> {
    let config = DatabaseConfig::from_env().ok().flatten()?;
    if config.engine != DatabaseEngine::Postgres {
        return None;
    }
    sqlx::postgres::PgPoolOptions::new()
        .max_connections(2)
        .acquire_timeout(Duration::from_secs(2))
        .connect_lazy(config.url.as_str())
        .ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base_policy(origins: &[&str]) -> CorsPolicy {
        CorsPolicy {
            allow_all_origins: false,
            allowed_origins: origins.iter().map(|value| (*value).to_owned()).collect(),
            allow_credentials: true,
            ..CorsPolicy::default()
        }
    }

    fn document(defaults: &[&str], environment: &str, overrides: &[&str]) -> CorsPolicyDocument {
        let mut environments = std::collections::BTreeMap::new();
        environments.insert(
            environment.to_owned(),
            CorsLayerSettings {
                allow_all_origins: None,
                allow_credentials: None,
                allowed_origins: overrides.iter().map(|value| (*value).to_owned()).collect(),
            },
        );
        CorsPolicyDocument {
            version: 4,
            defaults: CorsLayerSettings {
                allow_all_origins: Some(false),
                allow_credentials: Some(true),
                allowed_origins: defaults.iter().map(|value| (*value).to_owned()).collect(),
            },
            environments,
        }
    }

    #[test]
    fn deployment_floor_is_never_removed() {
        let base = base_policy(&["https://console.example.com"]);
        let doc = document(&["https://policy.example.com"], "production", &[]);
        let effective = resolve_effective_cors_policy(&base, Some(&doc), "production");
        assert_eq!(
            vec![
                "https://console.example.com".to_owned(),
                "https://policy.example.com".to_owned()
            ],
            effective.allowed_origins()
        );
        assert_eq!(CorsOriginSource::Deployment, effective.origins[0].source);
        assert_eq!(CorsOriginSource::PolicyDefault, effective.origins[1].source);
    }

    #[test]
    fn environment_inherits_defaults_and_appends_its_own_origins() {
        let base = base_policy(&[]);
        let doc = document(
            &["https://policy.example.com"],
            "staging",
            &["https://staging.example.com"],
        );
        let staging = resolve_effective_cors_policy(&base, Some(&doc), "staging");
        assert_eq!(
            vec![
                "https://policy.example.com".to_owned(),
                "https://staging.example.com".to_owned()
            ],
            staging.allowed_origins()
        );
        let production = resolve_effective_cors_policy(&base, Some(&doc), "production");
        assert_eq!(
            vec!["https://policy.example.com".to_owned()],
            production.allowed_origins()
        );
    }

    #[test]
    fn environment_flag_overrides_defaults() {
        let base = base_policy(&[]);
        let mut doc = document(&["https://policy.example.com"], "test", &[]);
        doc.defaults.allow_credentials = Some(true);
        doc.environments
            .get_mut("test")
            .expect("override")
            .allow_credentials = Some(false);
        let effective = resolve_effective_cors_policy(&base, Some(&doc), "test");
        assert!(!effective.allow_credentials);
        let other = resolve_effective_cors_policy(&base, Some(&doc), "development");
        assert!(other.allow_credentials);
    }

    #[test]
    fn production_forces_allow_all_off() {
        let base = base_policy(&[]);
        let mut doc = document(&[], "production", &[]);
        doc.defaults.allow_all_origins = Some(true);
        let effective = resolve_effective_cors_policy(&base, Some(&doc), "production");
        assert!(!effective.allow_all_origins);
        let development = resolve_effective_cors_policy(&base, Some(&doc), "development");
        assert!(development.allow_all_origins);
    }

    #[test]
    fn empty_document_is_reported_as_no_override() {
        let base = base_policy(&["https://console.example.com"]);
        let effective = resolve_effective_cors_policy(&base, None, "production");
        assert!(!effective.has_policy_overrides);
        let empty = CorsPolicyDocument::default();
        assert!(
            !resolve_effective_cors_policy(&base, Some(&empty), "production").has_policy_overrides
        );
    }

    #[test]
    fn origins_are_deduplicated_across_layers() {
        let base = base_policy(&["https://console.example.com"]);
        let doc = document(
            &["https://console.example.com"],
            "test",
            &["https://console.example.com"],
        );
        let effective = resolve_effective_cors_policy(&base, Some(&doc), "test");
        assert_eq!(
            vec!["https://console.example.com".to_owned()],
            effective.allowed_origins()
        );
    }

    #[test]
    fn normalizes_exact_origins_and_rejects_unsafe_entries() {
        assert_eq!(
            "https://mall.example.com:8443",
            normalize_cors_origin("HTTPS://Mall.Example.com:8443/").expect("origin")
        );
        assert_eq!(
            "https://**.example.com",
            normalize_cors_origin("https://**.example.com").expect("wildcard")
        );
        for origin in [
            "",
            "*",
            "https://*",
            "https://**.com",
            "https://evil.example.com/path",
            "https://user@evil.example.com",
            "javascript:alert(1)",
            "ftp://files.example.com",
            "https://example .com",
        ] {
            assert!(
                normalize_cors_origin(origin).is_err(),
                "{origin} must be rejected"
            );
        }
    }

    #[test]
    fn production_rejects_allow_all() {
        let layer = CorsLayerSettings {
            allow_all_origins: Some(true),
            ..CorsLayerSettings::default()
        };
        assert!(normalize_cors_layer_settings(layer.clone(), true).is_err());
        assert!(normalize_cors_layer_settings(layer, false).is_ok());
    }

    #[test]
    fn layer_validation_deduplicates_in_order() {
        let layer = CorsLayerSettings {
            allow_all_origins: None,
            allow_credentials: Some(true),
            allowed_origins: vec![
                "https://a.example.com".to_owned(),
                "https://a.example.com".to_owned(),
                "https://b.example.com".to_owned(),
            ],
        };
        let normalized = normalize_cors_layer_settings(layer, false).expect("valid");
        assert_eq!(
            vec![
                "https://a.example.com".to_owned(),
                "https://b.example.com".to_owned()
            ],
            normalized.allowed_origins
        );
    }

    #[test]
    fn lifecycle_environment_normalization_is_closed() {
        assert_eq!(Some("development"), normalize_lifecycle_environment("dev"));
        assert_eq!(Some("test"), normalize_lifecycle_environment(" testing "));
        assert_eq!(Some("staging"), normalize_lifecycle_environment("STAGING"));
        assert_eq!(Some("demo"), normalize_lifecycle_environment("demo"));
        assert_eq!(Some("production"), normalize_lifecycle_environment("prod"));
        assert_eq!(
            Some("production"),
            normalize_lifecycle_environment("Production")
        );
        assert_eq!(None, normalize_lifecycle_environment("qa"));
        assert_eq!(None, normalize_lifecycle_environment(""));
    }
}
