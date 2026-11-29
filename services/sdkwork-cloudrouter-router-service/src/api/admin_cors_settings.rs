//! Platform CORS settings (`/backend/v3/api/system/cors/settings`).
//!
//! The console surface of `CORS_SPEC.md` §2 layer 3. One document holds the
//! platform policy defaults (every lifecycle environment) and per-environment
//! overrides; the response also reports the read-only deployment floor and the
//! merged effective policy, so an operator can see what each layer contributes.
//!
//! Merge semantics are implemented once in
//! [`sdkwork_cloudrouter_http::resolve_effective_cors_policy`] and shared with
//! the runtime [`sdkwork_cloudrouter_http::CloudRouterCorsPolicySource`]:
//!
//! - origins merge by union (deployment ∪ defaults ∪ environment), deployment
//!   first and de-duplicated;
//! - `allowAllOrigins` / `allowCredentials` resolve by the most specific
//!   explicit value (environment override, then defaults, then the deployment
//!   posture);
//! - a production-like environment never honors `allowAllOrigins`.

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{Query, State};
use axum::http::HeaderMap;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};

use crate::api::command_error::{
    command_error_from_request_id as request_id_error, command_error_response,
    system_error_response, ApiCommandError,
};
use crate::api::request_id::generate_server_request_id;
use crate::api::response::{bad_request, domain_conflict_response, success_envelope};
use crate::api::text_normalization::parse_json_body;
use crate::application::EntityUuidGenerator;
use crate::domain::DomainError;
use crate::ports::{CorsPolicySnapshot, CorsPolicyStore, CorsPolicySubject, SaveCorsPolicyCommand};
use sdkwork_cloudrouter_http::{
    cloud_service_security_policy, cors_environment_is_production_like,
    normalize_cors_layer_settings, resolve_cloud_web_environment_from_process_env,
    resolve_cors_environment_from_process_env, resolve_effective_cors_policy, CorsLayerSettings,
    CorsOriginSource, CorsPolicyDocument, CORS_LIFECYCLE_ENVIRONMENTS, CORS_POLICY_CACHE_TTL_SECS,
};
use sdkwork_utils_rust::datetime::current_timestamp_string;

const CORS_SETTINGS_PATH: &str = "/backend/v3/api/system/cors/settings";

#[derive(Clone)]
struct AdminCorsSettingsState {
    store: Arc<dyn CorsPolicyStore + Send + Sync>,
    entity_uuid_generator: Arc<dyn EntityUuidGenerator + Send + Sync>,
    environment: String,
    production_like: bool,
    deployment_policy: sdkwork_web_core::CorsPolicy,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CorsSettingsQuery {
    #[serde(default)]
    environment: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CorsSettingsUpdateRequest {
    #[serde(default)]
    environment: Option<String>,
    #[serde(default)]
    expected_version: Option<String>,
    #[serde(default)]
    defaults: Option<CorsLayerUpdateRequest>,
    #[serde(default)]
    environment_override: Option<CorsLayerUpdateRequest>,
    #[serde(default)]
    clear_environment_override: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CorsLayerUpdateRequest {
    #[serde(default)]
    allow_all_origins: Option<bool>,
    #[serde(default)]
    allow_credentials: Option<bool>,
    #[serde(default)]
    allowed_origins: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CorsLayerResponse {
    #[serde(skip_serializing_if = "Option::is_none")]
    allow_all_origins: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    allow_credentials: Option<bool>,
    allowed_origins: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CorsEffectiveResponse {
    allow_all_origins: bool,
    allow_credentials: bool,
    allowed_origins: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CorsResolvedOriginResponse {
    origin: String,
    source: &'static str,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CorsSettingsResponse {
    environment: String,
    production_like: bool,
    /// API_SPEC §13: int64 wire values are decimal strings.
    version: String,
    cache_ttl_seconds: u64,
    effective: CorsEffectiveResponse,
    origins: Vec<CorsResolvedOriginResponse>,
    deployment: CorsLayerResponse,
    defaults: CorsLayerResponse,
    #[serde(skip_serializing_if = "Option::is_none")]
    environment_override: Option<CorsLayerResponse>,
    environment_options: Vec<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    applied_at: Option<String>,
}

/// Builds the platform CORS settings router.
pub fn admin_cors_settings_router_with_store(
    store: Arc<dyn CorsPolicyStore + Send + Sync>,
    entity_uuid_generator: Arc<dyn EntityUuidGenerator + Send + Sync>,
) -> Router {
    let environment = resolve_cors_environment_from_process_env();
    let deployment_policy =
        cloud_service_security_policy(&resolve_cloud_web_environment_from_process_env()).cors;
    Router::new()
        .route(
            CORS_SETTINGS_PATH,
            get(fetch_cors_settings).patch(update_cors_settings),
        )
        .with_state(AdminCorsSettingsState {
            store,
            entity_uuid_generator,
            production_like: cors_environment_is_production_like(&environment),
            environment,
            deployment_policy,
        })
}

async fn fetch_cors_settings(
    State(state): State<AdminCorsSettingsState>,
    _scoped: crate::api::admin_sql_subject::SqlScopedAdminSubject,
    _headers: HeaderMap,
    Query(query): Query<CorsSettingsQuery>,
) -> Response {
    let environment = match resolve_requested_environment(&state, query.environment.as_deref()) {
        Ok(environment) => environment,
        Err(message) => return bad_request(message),
    };
    let snapshot = match state.store.load_platform_document().await {
        Ok(snapshot) => snapshot,
        Err(error) => {
            return system_error_response("the platform CORS policy store is unavailable", error)
        }
    };
    Json(success_envelope(to_response(
        &state,
        &environment,
        &snapshot,
    )))
    .into_response()
}

async fn update_cors_settings(
    State(state): State<AdminCorsSettingsState>,
    scoped: crate::api::admin_sql_subject::SqlScopedAdminSubject,
    _headers: HeaderMap,
    Query(query): Query<CorsSettingsQuery>,
    body: Bytes,
) -> Response {
    let request = match parse_json_body::<CorsSettingsUpdateRequest>(&body, "CORS settings") {
        Ok(request) => request,
        Err(message) => return bad_request(message),
    };
    // The query parameter wins so a console link can pin the environment, but
    // the SDK body field is accepted because a PATCH has no `params` slot in the
    // generated client.
    let environment = match resolve_requested_environment(
        &state,
        query
            .environment
            .as_deref()
            .or(request.environment.as_deref()),
    ) {
        Ok(environment) => environment,
        Err(message) => return bad_request(message),
    };
    let snapshot = match state.store.load_platform_document().await {
        Ok(snapshot) => snapshot,
        Err(error) => {
            return system_error_response("the platform CORS policy store is unavailable", error)
        }
    };
    if let Some(expected_version) = request.expected_version.as_deref() {
        let expected_version = match expected_version.trim().parse::<i64>() {
            Ok(version) if version >= 0 => version,
            _ => return bad_request("expectedVersion must be a non-negative decimal integer"),
        };
        if expected_version != snapshot.version {
            return domain_conflict_response(DomainError::new(format!(
                "the platform CORS policy changed (expected version {expected_version}, current {})",
                snapshot.version
            )));
        }
    }
    let document = match build_updated_document(&state, &environment, &snapshot, request) {
        Ok(document) => document,
        Err(message) => return bad_request(message),
    };
    let command = match build_save_command(state.clone(), scoped.into(), document) {
        Ok(command) => command,
        Err(error) => return command_error_response(error, "the CORS settings command is invalid"),
    };
    match state.store.save_platform_document(command).await {
        Ok(snapshot) => {
            invalidate_shared_runtime_source();
            Json(success_envelope(to_response(
                &state,
                &environment,
                &snapshot,
            )))
            .into_response()
        }
        Err(error) => system_error_response("the platform CORS policy store is unavailable", error),
    }
}

fn resolve_requested_environment(
    state: &AdminCorsSettingsState,
    requested: Option<&str>,
) -> Result<String, String> {
    let Some(requested) = requested.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(state.environment.clone());
    };
    match sdkwork_cloudrouter_http::normalize_lifecycle_environment(requested) {
        Some(environment) if environment == state.environment => Ok(environment.to_owned()),
        // The deployment floor and therefore the effective policy are
        // process-scoped: another environment's floor cannot be resolved here,
        // and returning this process's floor under another name would be wrong.
        // Each environment manages its own override from its own console.
        Some(environment) => Err(format!(
            "the platform CORS policy of `{environment}` is managed by that environment's console; this process serves `{}`",
            state.environment
        )),
        None => Err(format!(
            "environment `{requested}` is not one of {}",
            CORS_LIFECYCLE_ENVIRONMENTS.join(", ")
        )),
    }
}

fn build_updated_document(
    _state: &AdminCorsSettingsState,
    environment: &str,
    snapshot: &CorsPolicySnapshot,
    request: CorsSettingsUpdateRequest,
) -> Result<CorsPolicyDocument, String> {
    let current = snapshot.document.clone().unwrap_or_default();
    let production_like = cors_environment_is_production_like(environment);
    let defaults = match request.defaults {
        Some(layer) => normalize_cors_layer_settings(layer.into_settings(), production_like)?,
        None => current.defaults.clone(),
    };
    let mut environments = current.environments.clone();
    if request.clear_environment_override && request.environment_override.is_some() {
        return Err(
            "clearEnvironmentOverride cannot be combined with environmentOverride".to_owned(),
        );
    }
    if request.clear_environment_override {
        environments.remove(environment);
    } else if let Some(layer) = request.environment_override {
        environments.insert(
            environment.to_owned(),
            normalize_cors_layer_settings(layer.into_settings(), production_like)?,
        );
    }
    Ok(CorsPolicyDocument {
        version: next_document_version(snapshot.version),
        defaults,
        environments,
    })
}

fn next_document_version(current: i64) -> i64 {
    if current <= 0 {
        1
    } else {
        current.saturating_add(1)
    }
}

impl CorsLayerUpdateRequest {
    fn into_settings(self) -> CorsLayerSettings {
        CorsLayerSettings {
            allow_all_origins: self.allow_all_origins,
            allow_credentials: self.allow_credentials,
            allowed_origins: self.allowed_origins,
        }
    }
}

fn build_save_command(
    state: AdminCorsSettingsState,
    subject: CorsPolicySubject,
    document: CorsPolicyDocument,
) -> Result<SaveCorsPolicyCommand, ApiCommandError> {
    let request_id = generate_server_request_id().map_err(request_id_error)?;
    Ok(SaveCorsPolicyCommand {
        subject,
        document,
        request_id,
        requested_at: current_timestamp_string(),
        audit_log_uuid: state
            .entity_uuid_generator
            .generate_entity_uuid()
            .map_err(ApiCommandError::System)?,
        config_snapshot_uuid: state
            .entity_uuid_generator
            .generate_entity_uuid()
            .map_err(ApiCommandError::System)?,
    })
}

fn invalidate_shared_runtime_source() {
    sdkwork_cloudrouter_http::invalidate_shared_cors_policy_cache();
}

fn to_response(
    state: &AdminCorsSettingsState,
    environment: &str,
    snapshot: &CorsPolicySnapshot,
) -> CorsSettingsResponse {
    let effective = resolve_effective_cors_policy(
        &state.deployment_policy,
        snapshot.document.as_ref(),
        environment,
    );
    let document = snapshot.document.clone().unwrap_or_default();
    CorsSettingsResponse {
        environment: environment.to_owned(),
        production_like: effective.production_like,
        version: snapshot.version.to_string(),
        cache_ttl_seconds: CORS_POLICY_CACHE_TTL_SECS,
        effective: CorsEffectiveResponse {
            allow_all_origins: effective.allow_all_origins,
            allow_credentials: effective.allow_credentials,
            allowed_origins: effective.allowed_origins(),
        },
        origins: effective
            .origins
            .iter()
            .map(|entry| CorsResolvedOriginResponse {
                origin: entry.origin.clone(),
                source: origin_source_label(entry.source),
            })
            .collect(),
        deployment: CorsLayerResponse {
            allow_all_origins: Some(state.deployment_policy.allow_all_origins),
            allow_credentials: Some(state.deployment_policy.allow_credentials),
            allowed_origins: state.deployment_policy.allowed_origins.clone(),
        },
        defaults: CorsLayerResponse {
            allow_all_origins: document.defaults.allow_all_origins,
            allow_credentials: document.defaults.allow_credentials,
            allowed_origins: document.defaults.allowed_origins.clone(),
        },
        environment_override: document.environment_override(environment).map(|layer| {
            CorsLayerResponse {
                allow_all_origins: layer.allow_all_origins,
                allow_credentials: layer.allow_credentials,
                allowed_origins: layer.allowed_origins.clone(),
            }
        }),
        environment_options: CORS_LIFECYCLE_ENVIRONMENTS.to_vec(),
        applied_at: snapshot.applied_at.clone(),
    }
}

fn origin_source_label(source: CorsOriginSource) -> &'static str {
    match source {
        CorsOriginSource::Deployment => "deployment",
        CorsOriginSource::PolicyDefault => "policyDefault",
        CorsOriginSource::Environment => "environment",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn state() -> AdminCorsSettingsState {
        AdminCorsSettingsState {
            store: Arc::new(UnusedStore),
            entity_uuid_generator: Arc::new(TestUuidGenerator),
            environment: "production".to_owned(),
            production_like: true,
            deployment_policy: sdkwork_web_core::CorsPolicy::default(),
        }
    }

    struct UnusedStore;

    impl CorsPolicyStore for UnusedStore {
        fn load_platform_document<'a>(
            &'a self,
        ) -> crate::ports::CorsPolicyStoreFuture<'a, CorsPolicySnapshot> {
            Box::pin(async { Ok(CorsPolicySnapshot::default()) })
        }

        fn save_platform_document<'a>(
            &'a self,
            command: SaveCorsPolicyCommand,
        ) -> crate::ports::CorsPolicyStoreFuture<'a, CorsPolicySnapshot> {
            Box::pin(async move {
                Ok(CorsPolicySnapshot {
                    document: Some(command.document),
                    version: 0,
                    applied_at: None,
                })
            })
        }
    }

    struct TestUuidGenerator;

    impl EntityUuidGenerator for TestUuidGenerator {
        fn generate_entity_uuid(&self) -> crate::domain::DomainResult<String> {
            Ok("test-uuid".to_owned())
        }
    }

    fn layer(origins: &[&str]) -> CorsLayerUpdateRequest {
        CorsLayerUpdateRequest {
            allow_all_origins: None,
            allow_credentials: None,
            allowed_origins: origins.iter().map(|value| (*value).to_owned()).collect(),
        }
    }

    #[test]
    fn update_bumps_the_version_and_preserves_other_environments() {
        let state = state();
        let mut environments = std::collections::BTreeMap::new();
        environments.insert(
            "staging".to_owned(),
            CorsLayerSettings {
                allow_all_origins: None,
                allow_credentials: Some(false),
                allowed_origins: vec!["https://staging.example.com".to_owned()],
            },
        );
        let snapshot = CorsPolicySnapshot {
            document: Some(CorsPolicyDocument {
                version: 7,
                defaults: CorsLayerSettings::default(),
                environments,
            }),
            version: 7,
            applied_at: None,
        };
        let request = CorsSettingsUpdateRequest {
            environment: None,
            expected_version: Some("7".to_owned()),
            defaults: Some(layer(&["https://policy.example.com"])),
            environment_override: Some(layer(&["https://prod.example.com"])),
            clear_environment_override: false,
        };
        let document =
            build_updated_document(&state, "production", &snapshot, request).expect("document");
        assert_eq!(8, document.version);
        assert_eq!(1, document.defaults.allowed_origins.len());
        assert_eq!(
            2,
            document.environments.len(),
            "the staging override must survive a production save"
        );
        assert!(document.environments.contains_key("production"));
    }

    #[test]
    fn clearing_an_environment_override_falls_back_to_defaults() {
        let state = state();
        let mut environments = std::collections::BTreeMap::new();
        environments.insert(
            "production".to_owned(),
            CorsLayerSettings {
                allow_all_origins: None,
                allow_credentials: None,
                allowed_origins: vec!["https://prod.example.com".to_owned()],
            },
        );
        let snapshot = CorsPolicySnapshot {
            document: Some(CorsPolicyDocument {
                version: 2,
                defaults: CorsLayerSettings::default(),
                environments,
            }),
            version: 2,
            applied_at: None,
        };
        let document = build_updated_document(
            &state,
            "production",
            &snapshot,
            CorsSettingsUpdateRequest {
                environment: None,
                expected_version: None,
                defaults: None,
                environment_override: None,
                clear_environment_override: true,
            },
        )
        .expect("document");
        assert!(document.environments.is_empty());
    }

    #[test]
    fn production_rejects_allow_all_from_the_console() {
        let state = state();
        let snapshot = CorsPolicySnapshot::default();
        let error = build_updated_document(
            &state,
            "production",
            &snapshot,
            CorsSettingsUpdateRequest {
                environment: None,
                expected_version: None,
                defaults: Some(CorsLayerUpdateRequest {
                    allow_all_origins: Some(true),
                    allow_credentials: None,
                    allowed_origins: Vec::new(),
                }),
                environment_override: None,
                clear_environment_override: false,
            },
        )
        .expect_err("production must reject allowAllOrigins");
        assert!(error.contains("allowAllOrigins"));
    }

    #[test]
    fn environment_is_process_scoped() {
        let state = state();
        assert!(resolve_requested_environment(&state, Some("qa")).is_err());
        assert!(resolve_requested_environment(&state, Some("staging")).is_err());
        assert_eq!(
            "production",
            resolve_requested_environment(&state, Some("production")).expect("production")
        );
        assert_eq!(
            "production",
            resolve_requested_environment(&state, None).expect("default")
        );
    }
}
