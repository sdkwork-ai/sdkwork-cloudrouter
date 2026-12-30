//! App-api read surface for the organization-scoped model-provider document.
//!
//! `GET /app/v3/api/ai/model_provider_config` resolves the caller's
//! `(tenant, organization)` from the verified dual-token subject, projects the
//! enabled upstream suppliers into local-provider routes (or one organization
//! pool provider according to the saved download strategy), and returns the
//! versioned document with an `ETag` validator. The optional `modality` query
//! (`text`/`llm`, `image`, `video`, `audio`, `music`) restricts every
//! provider's model list to that modality surface; omitting it serves all
//! modalities. Each provider carries its own organization-scoped `ok-` gateway
//! key issued for the authenticated member; upstream account credentials and
//! account ids are never exposed, and the validator is isolated per member and
//! requested modality.

use std::collections::BTreeMap;
use std::sync::Arc;

use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};

use crate::api::app_sql_subject::RequiredAppSqlScopedSubject;
use crate::api::response::{bad_request, problem_from_wire_code, success_envelope};
use crate::domain::{session_modality_from_wire, DomainError, SessionAccountGroupModality};
use crate::ports::{
    AppModelProviderConfig, AppModelProviderConfigFuture, AppModelProviderConfigStore,
    AppModelProviderConfigSubject,
};

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct AppModelProviderConfigQuery {
    modality: Option<String>,
}

fn parse_optional_modality(
    value: Option<&str>,
) -> Result<Option<SessionAccountGroupModality>, String> {
    let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(None);
    };
    session_modality_from_wire(value)
        .map(Some)
        .ok_or_else(|| format!("modality '{value}' is not supported"))
}

#[derive(Clone)]
struct AppModelProviderConfigState {
    store: Arc<dyn AppModelProviderConfigStore + Send + Sync>,
}

struct UnavailableAppModelProviderConfigStore;

impl AppModelProviderConfigStore for UnavailableAppModelProviderConfigStore {
    fn load_model_provider_config<'a>(
        &'a self,
        _subject: AppModelProviderConfigSubject,
    ) -> AppModelProviderConfigFuture<'a, AppModelProviderConfig> {
        Box::pin(async {
            Err(DomainError::new(
                "model provider config store is not configured",
            ))
        })
    }
}

/// Router with the fail-closed placeholder store.
pub fn app_model_provider_config_router() -> Router {
    app_model_provider_config_router_with_store(Arc::new(UnavailableAppModelProviderConfigStore))
}

/// Router wired to the organization-scoped provider config store.
pub fn app_model_provider_config_router_with_store(
    store: Arc<dyn AppModelProviderConfigStore + Send + Sync>,
) -> Router {
    Router::new()
        .route(
            "/app/v3/api/ai/model_provider_config",
            get(fetch_model_provider_config),
        )
        .with_state(AppModelProviderConfigState { store })
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppModelProviderConfigResponse {
    schema_version: String,
    version: String,
    updated_at: String,
    providers: Vec<AppModelProviderResponse>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppModelProviderResponse {
    provider: String,
    provider_code: String,
    display_name: String,
    display_name_i18n: BTreeMap<String, String>,
    supplier_type: String,
    protocol: String,
    api: String,
    sort_order: i32,
    upstream_id: String,
    api_key: String,
    models: Vec<AppModelProviderModelResponse>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppModelProviderModelResponse {
    id: String,
    name: String,
    vendor_code: String,
    model_id: String,
}

impl From<AppModelProviderConfig> for AppModelProviderConfigResponse {
    fn from(config: AppModelProviderConfig) -> Self {
        Self {
            schema_version: config.schema_version,
            version: config.version,
            updated_at: config.updated_at,
            providers: config
                .providers
                .into_iter()
                .map(|provider| AppModelProviderResponse {
                    provider: provider.provider,
                    provider_code: provider.provider_code,
                    display_name: provider.display_name,
                    display_name_i18n: provider.display_name_i18n,
                    supplier_type: provider.supplier_type,
                    protocol: provider.protocol,
                    api: provider.api,
                    sort_order: provider.sort_order,
                    upstream_id: provider.upstream_id,
                    api_key: provider.api_key,
                    models: provider
                        .models
                        .into_iter()
                        .map(|model| AppModelProviderModelResponse {
                            id: model.id,
                            name: model.name,
                            vendor_code: model.vendor_code,
                            model_id: model.model_id,
                        })
                        .collect(),
                })
                .collect(),
        }
    }
}

fn etag_of(version: &str, user_id: i64, modality: Option<SessionAccountGroupModality>) -> String {
    // The served document contains a user-specific organization `ok-` key and
    // depends on the requested modality, so the validator must isolate the
    // representation per member and per modality as well as per config version.
    // A member must never receive a 304 for another member's or modality's
    // provider document.
    match modality {
        Some(modality) => format!("\"mpc-{version}-u{user_id}-m{}\"", modality.wire_modality()),
        None => format!("\"mpc-{version}-u{user_id}\""),
    }
}

fn if_none_match_matches(headers: &HeaderMap, etag: &str) -> bool {
    let Some(value) = headers
        .get(header::IF_NONE_MATCH)
        .and_then(|value| value.to_str().ok())
    else {
        return false;
    };
    value
        .split(',')
        .map(str::trim)
        .any(|candidate| candidate == "*" || candidate.trim_start_matches("W/") == etag)
}

async fn fetch_model_provider_config(
    State(state): State<AppModelProviderConfigState>,
    RequiredAppSqlScopedSubject(subject): RequiredAppSqlScopedSubject,
    Query(query): Query<AppModelProviderConfigQuery>,
    headers: HeaderMap,
) -> Response {
    if subject.organization_id <= 0 {
        return problem_from_wire_code(
            "40304",
            "The organization model configuration requires an organization login",
        )
        .into_response();
    }
    let modality = match parse_optional_modality(query.modality.as_deref()) {
        Ok(modality) => modality,
        Err(message) => return bad_request(message),
    };
    let subject = AppModelProviderConfigSubject {
        tenant_id: subject.tenant_id,
        organization_id: subject.organization_id,
        user_id: subject.user_id,
        modality,
    };
    match state.store.load_model_provider_config(subject).await {
        Ok(config) => {
            let etag = etag_of(&config.version, subject.user_id, modality);
            if if_none_match_matches(&headers, &etag) {
                let mut not_modified = StatusCode::NOT_MODIFIED.into_response();
                if let Ok(value) = HeaderValue::from_str(&etag) {
                    not_modified.headers_mut().insert(header::ETAG, value);
                }
                not_modified
                    .headers_mut()
                    .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
                return not_modified;
            }
            let mut response = Json(success_envelope(AppModelProviderConfigResponse::from(
                config,
            )))
            .into_response();
            if let Ok(value) = HeaderValue::from_str(&etag) {
                response.headers_mut().insert(header::ETAG, value);
            }
            response
                .headers_mut()
                .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
            response
        }
        Err(error) => {
            tracing::error!(error = %error, "app model provider config read failed");
            problem_from_wire_code("5000", "An internal error occurred").into_response()
        }
    }
}

/// Route table kept for route-manifest parity assertions.
pub const APP_MODEL_PROVIDER_CONFIG_ROUTES: [(&str, &str); 1] =
    [("GET", "/app/v3/api/ai/model_provider_config")];
