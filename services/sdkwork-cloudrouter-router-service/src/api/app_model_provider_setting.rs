//! Backend administration surface for the organization client model-provider
//! download strategy (`organization_pool` or `per_upstream`).

use std::sync::Arc;

use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};

use crate::api::admin_sql_subject::RequiredAdminSqlScopedSubject;
use crate::api::response::{problem_from_wire_code, success_envelope};
use crate::ports::{
    AppModelProviderSetting, AppModelProviderSettingStore, AppModelProviderSettingSubject,
    ModelProviderDownloadStrategy, UnavailableAppModelProviderSettingStore,
};

#[derive(Clone)]
struct AppModelProviderSettingState {
    store: Arc<dyn AppModelProviderSettingStore + Send + Sync>,
}

/// Fail-closed router used when no database store is composed.
pub fn app_model_provider_setting_router() -> Router {
    app_model_provider_setting_router_with_store(Arc::new(
        UnavailableAppModelProviderSettingStore,
    ))
}

/// Router wired to the organization-scoped provider setting store.
pub fn app_model_provider_setting_router_with_store(
    store: Arc<dyn AppModelProviderSettingStore + Send + Sync>,
) -> Router {
    Router::new()
        .route(
            "/backend/v3/api/ai/model_provider_settings",
            get(retrieve_model_provider_setting).put(update_model_provider_setting),
        )
        .with_state(AppModelProviderSettingState { store })
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppModelProviderSettingItem {
    download_strategy: &'static str,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppModelProviderSettingEnvelope {
    item: AppModelProviderSettingItem,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct UpdateModelProviderSettingRequest {
    download_strategy: String,
}

impl From<AppModelProviderSetting> for AppModelProviderSettingEnvelope {
    fn from(setting: AppModelProviderSetting) -> Self {
        Self {
            item: AppModelProviderSettingItem {
                download_strategy: setting.download_strategy.as_str(),
            },
        }
    }
}

fn subject_of(
    scoped: RequiredAdminSqlScopedSubject,
) -> Result<AppModelProviderSettingSubject, Response> {
    let subject = scoped.0;
    if subject.organization_id <= 0 {
        return Err(problem_from_wire_code(
            "40304",
            "The model provider download strategy requires an organization login",
        )
        .into_response());
    }
    Ok(AppModelProviderSettingSubject {
        tenant_id: subject.tenant_id,
        organization_id: subject.organization_id,
        user_id: subject.operator_id,
    })
}

async fn retrieve_model_provider_setting(
    State(state): State<AppModelProviderSettingState>,
    scoped: RequiredAdminSqlScopedSubject,
) -> Response {
    let subject = match subject_of(scoped) {
        Ok(subject) => subject,
        Err(response) => return response,
    };
    match state.store.load_setting(subject).await {
        Ok(setting) => Json(success_envelope(AppModelProviderSettingEnvelope::from(
            setting,
        )))
        .into_response(),
        Err(error) => {
            tracing::error!(error = %error, "model provider setting read failed");
            problem_from_wire_code("5000", "An internal error occurred").into_response()
        }
    }
}

async fn update_model_provider_setting(
    State(state): State<AppModelProviderSettingState>,
    scoped: RequiredAdminSqlScopedSubject,
    Json(request): Json<UpdateModelProviderSettingRequest>,
) -> Response {
    let subject = match subject_of(scoped) {
        Ok(subject) => subject,
        Err(response) => return response,
    };
    let Some(strategy) = ModelProviderDownloadStrategy::parse(&request.download_strategy) else {
        return problem_from_wire_code(
            "4001",
            "downloadStrategy must be organization_pool or per_upstream",
        )
        .into_response();
    };
    match state.store.update_setting(subject, strategy).await {
        Ok(setting) => Json(success_envelope(AppModelProviderSettingEnvelope::from(
            setting,
        )))
        .into_response(),
        Err(error) => {
            tracing::error!(error = %error, "model provider setting update failed");
            problem_from_wire_code("5000", "An internal error occurred").into_response()
        }
    }
}

/// Route table kept for route-manifest parity assertions.
pub const APP_MODEL_PROVIDER_SETTING_ROUTES: [(&str, &str); 2] = [
    ("GET", "/backend/v3/api/ai/model_provider_settings"),
    ("PUT", "/backend/v3/api/ai/model_provider_settings"),
];
