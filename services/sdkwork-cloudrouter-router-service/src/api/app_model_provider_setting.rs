//! Backend administration surface for the organization client model-provider
//! download strategy (`organization_pool` or `per_upstream`) and the
//! customizable, localized model-group display names.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

use axum::extract::State;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};

use crate::api::admin_sql_subject::RequiredAdminSqlScopedSubject;
use crate::api::response::{problem_from_wire_code, success_envelope};
use crate::ports::{
    AppModelProviderGroupName, AppModelProviderSetting, AppModelProviderSettingStore,
    AppModelProviderSettingSubject, ModelProviderDownloadStrategy,
    UnavailableAppModelProviderSettingStore,
};

const MAX_GROUP_NAMES: usize = 64;
const MAX_PROVIDER_KEY_CHARS: usize = 64;
const MAX_DISPLAY_NAME_CHARS: usize = 128;
const MAX_I18N_LOCALES: usize = 32;
const MAX_LOCALE_KEY_CHARS: usize = 35;
const MAX_I18N_VALUE_CHARS: usize = 128;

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
struct AppModelProviderGroupItem {
    provider_key: String,
    display_name: String,
    display_name_i18n: BTreeMap<String, String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppModelProviderSettingItem {
    download_strategy: &'static str,
    groups: Vec<AppModelProviderGroupItem>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppModelProviderSettingEnvelope {
    item: AppModelProviderSettingItem,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct UpdateModelProviderGroupRequest {
    provider_key: String,
    display_name: String,
    #[serde(default)]
    display_name_i18n: Option<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct UpdateModelProviderSettingRequest {
    download_strategy: String,
    /// Omit to keep the stored group names; send an array (including an empty
    /// array) to replace them.
    #[serde(default)]
    groups: Option<Vec<UpdateModelProviderGroupRequest>>,
}

impl From<AppModelProviderGroupName> for AppModelProviderGroupItem {
    fn from(group: AppModelProviderGroupName) -> Self {
        Self {
            provider_key: group.provider_key,
            display_name: group.display_name,
            display_name_i18n: group.display_name_i18n,
        }
    }
}

impl From<AppModelProviderSetting> for AppModelProviderSettingEnvelope {
    fn from(setting: AppModelProviderSetting) -> Self {
        Self {
            item: AppModelProviderSettingItem {
                download_strategy: setting.download_strategy.as_str(),
                groups: setting.groups.into_iter().map(Into::into).collect(),
            },
        }
    }
}

fn bad_request(message: impl Into<String>) -> Response {
    let message: String = message.into();
    problem_from_wire_code("4001", &message).into_response()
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

fn is_valid_provider_key(value: &str) -> bool {
    let mut bytes = value.bytes();
    let Some(first) = bytes.next() else {
        return false;
    };
    if value.chars().count() > MAX_PROVIDER_KEY_CHARS {
        return false;
    }
    if !first.is_ascii_lowercase() && !first.is_ascii_digit() {
        return false;
    }
    bytes.all(|byte| {
        byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'_' || byte == b'-'
    })
}

fn is_valid_locale_key(value: &str) -> bool {
    !value.is_empty()
        && value.chars().count() <= MAX_LOCALE_KEY_CHARS
        && value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
}

fn normalize_group_display_name(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() || trimmed.chars().count() > MAX_DISPLAY_NAME_CHARS {
        return Err(format!(
            "displayName must be non-empty and at most {MAX_DISPLAY_NAME_CHARS} characters"
        ));
    }
    Ok(trimmed.to_owned())
}

fn normalize_group_i18n(
    value: Option<serde_json::Value>,
) -> Result<BTreeMap<String, String>, String> {
    let Some(value) = value else {
        return Ok(BTreeMap::new());
    };
    let object = value
        .as_object()
        .ok_or_else(|| "displayNameI18n must be an object".to_owned())?;
    if object.len() > MAX_I18N_LOCALES {
        return Err(format!(
            "displayNameI18n supports at most {MAX_I18N_LOCALES} locales"
        ));
    }
    let mut normalized = BTreeMap::new();
    for (key, item) in object {
        let key = key.trim();
        if !is_valid_locale_key(key) {
            return Err(format!(
                "displayNameI18n locale keys must be ASCII letters, digits, '-' or '_' and at most {MAX_LOCALE_KEY_CHARS} characters"
            ));
        }
        let text = item
            .as_str()
            .ok_or_else(|| "displayNameI18n values must be strings".to_owned())?
            .trim();
        if text.is_empty() || text.chars().count() > MAX_I18N_VALUE_CHARS {
            return Err(format!(
                "displayNameI18n values must be non-empty and at most {MAX_I18N_VALUE_CHARS} characters"
            ));
        }
        normalized.insert(key.to_owned(), text.to_owned());
    }
    Ok(normalized)
}

fn normalize_groups(
    groups: Vec<UpdateModelProviderGroupRequest>,
) -> Result<Vec<AppModelProviderGroupName>, String> {
    if groups.len() > MAX_GROUP_NAMES {
        return Err(format!(
            "groups supports at most {MAX_GROUP_NAMES} entries"
        ));
    }
    let mut seen = BTreeSet::new();
    let mut normalized = Vec::with_capacity(groups.len());
    for group in groups {
        let provider_key = group.provider_key.trim().to_ascii_lowercase();
        if !is_valid_provider_key(&provider_key) {
            return Err(format!(
                "providerKey must start with a lowercase letter or digit, contain only lowercase letters, digits, '-' or '_', and be at most {MAX_PROVIDER_KEY_CHARS} characters"
            ));
        }
        if !seen.insert(provider_key.clone()) {
            return Err(format!("duplicate providerKey: {provider_key}"));
        }
        let display_name = normalize_group_display_name(&group.display_name)?;
        let display_name_i18n = normalize_group_i18n(group.display_name_i18n)?;
        normalized.push(AppModelProviderGroupName {
            provider_key,
            display_name,
            display_name_i18n,
        });
    }
    Ok(normalized)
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
        return bad_request("downloadStrategy must be organization_pool or per_upstream");
    };
    let groups = match request.groups {
        Some(groups) => match normalize_groups(groups) {
            Ok(groups) => Some(groups),
            Err(message) => return bad_request(message),
        },
        None => None,
    };
    match state.store.update_setting(subject, strategy, groups).await {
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
