use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::State;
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
use crate::api::response::{bad_request, success_envelope};
use crate::api::text_normalization::parse_json_body;
use crate::application::EntityUuidGenerator;
use crate::ports::{
    AdminAuthAccountScopePolicy, AdminAuthInviteCodePolicy, AdminAuthSettings,
    AdminAuthSettingsStore, AdminAuthSettingsSubject, AdminAuthVerificationPolicy,
    AdminAuthWechatMiniProgram, AdminAuthWechatOfficialAccount, AdminAuthWechatSettings,
    GetAdminAuthSettingsQuery, UpdateAdminAuthSettingsCommand, MAX_AUTH_SESSION_TTL_DAYS,
    MIN_AUTH_SESSION_TTL_DAYS,
};
use sdkwork_utils_rust::datetime::current_timestamp_string;

#[derive(Clone)]
struct AdminAuthSettingsState {
    store: Arc<dyn AdminAuthSettingsStore + Send + Sync>,
    entity_uuid_generator: Arc<dyn EntityUuidGenerator + Send + Sync>,
    /// Verifier-bounded maximum the login issuer may sign for this deployment.
    max_session_ttl_days: u32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthSettingsUpdateRequest {
    left_rail_mode: Option<String>,
    login_methods: Option<Vec<String>>,
    oauth_login_enabled: Option<bool>,
    oauth_providers: Option<Vec<String>>,
    oauth_region: Option<String>,
    qr_login_enabled: Option<bool>,
    qr_login_type: Option<String>,
    /// Login credential (`auth token`) lifetime in days.
    session_ttl_days: Option<u32>,
    recovery_methods: Option<Vec<String>>,
    register_methods: Option<Vec<String>>,
    verification_policy: Option<AdminAuthVerificationPolicyUpdateRequest>,
    invite_code_policy: Option<AdminAuthInviteCodePolicyUpdateRequest>,
    account_scope_policy: Option<AdminAuthAccountScopePolicyUpdateRequest>,
    wechat: Option<AdminAuthWechatUpdateRequest>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthInviteCodePolicyUpdateRequest {
    register_required: Option<bool>,
    login_required: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthAccountScopePolicyUpdateRequest {
    personal_login_enabled: Option<bool>,
    enterprise_login_enabled: Option<bool>,
    personal_registration_enabled: Option<bool>,
    enterprise_registration_enabled: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthVerificationPolicyUpdateRequest {
    email_code_login_enabled: Option<bool>,
    email_registration_verification_required: Option<bool>,
    phone_code_login_enabled: Option<bool>,
    phone_registration_verification_required: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatUpdateRequest {
    /// Portal origin the auth service composes the QR login URL from.
    web_login_origin: Option<String>,
    /// `Some(None)` clears the association, `None` leaves it untouched.
    #[serde(default, deserialize_with = "deserialize_association_patch")]
    official_account: Option<Option<AdminAuthWechatOfficialAccountRequest>>,
    /// `Some(None)` clears the association, `None` leaves it untouched.
    #[serde(default, deserialize_with = "deserialize_association_patch")]
    mini_program: Option<Option<AdminAuthWechatMiniProgramRequest>>,
}

/// Distinguishes an omitted association field from an explicit `null`.
///
/// The settings update is a PATCH: an omitted `officialAccount` keeps the stored
/// association, while `"officialAccount": null` removes it. Serde's plain
/// `Option<Option<T>>` collapses both cases into `None`, so the outer level is
/// rebuilt here.
fn deserialize_association_patch<'de, D, T>(
    deserializer: D,
) -> Result<Option<Option<T>>, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatOfficialAccountRequest {
    account_id: String,
    display_name: Option<String>,
    app_id: Option<String>,
    original_id: Option<String>,
    scene: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatMiniProgramRequest {
    account_id: String,
    display_name: Option<String>,
    app_id: Option<String>,
    path: Option<String>,
    env: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthSettingsResponse {
    left_rail_mode: String,
    login_methods: Vec<String>,
    oauth_login_enabled: bool,
    oauth_providers: Vec<String>,
    oauth_region: String,
    qr_login_enabled: bool,
    qr_login_type: String,
    session_ttl_days: u32,
    /// Verifier-bounded maximum the login issuer may sign for this deployment.
    session_ttl_days_max: u32,
    recovery_methods: Vec<String>,
    register_methods: Vec<String>,
    verification_policy: AdminAuthVerificationPolicyResponse,
    invite_code_policy: AdminAuthInviteCodePolicyResponse,
    account_scope_policy: AdminAuthAccountScopePolicyResponse,
    wechat: AdminAuthWechatResponse,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthInviteCodePolicyResponse {
    register_required: bool,
    login_required: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthAccountScopePolicyResponse {
    personal_login_enabled: bool,
    enterprise_login_enabled: bool,
    personal_registration_enabled: bool,
    enterprise_registration_enabled: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthVerificationPolicyResponse {
    email_code_login_enabled: bool,
    email_registration_verification_required: bool,
    phone_code_login_enabled: bool,
    phone_registration_verification_required: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatResponse {
    web_login_origin: String,
    official_account: Option<AdminAuthWechatOfficialAccountResponse>,
    mini_program: Option<AdminAuthWechatMiniProgramResponse>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatOfficialAccountResponse {
    account_id: String,
    display_name: String,
    app_id: String,
    original_id: String,
    scene: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatMiniProgramResponse {
    account_id: String,
    display_name: String,
    app_id: String,
    path: String,
    env: String,
}

pub fn admin_auth_settings_router_with_store(
    store: Arc<dyn AdminAuthSettingsStore + Send + Sync>,
    entity_uuid_generator: Arc<dyn EntityUuidGenerator + Send + Sync>,
    max_session_ttl_days: u32,
) -> Router {
    Router::new()
        .route(
            "/backend/v3/api/system/auth/settings",
            get(fetch_auth_settings).patch(update_auth_settings),
        )
        .with_state(AdminAuthSettingsState {
            store,
            entity_uuid_generator,
            max_session_ttl_days: max_session_ttl_days
                .clamp(MIN_AUTH_SESSION_TTL_DAYS, MAX_AUTH_SESSION_TTL_DAYS),
        })
}

async fn fetch_auth_settings(
    State(state): State<AdminAuthSettingsState>,
    scoped: crate::api::admin_sql_subject::SqlScopedAdminSubject,
    _headers: HeaderMap,
) -> Response {
    let subject = scoped.into();

    match state
        .store
        .get_auth_settings(GetAdminAuthSettingsQuery { subject })
        .await
    {
        Ok(settings) => Json(success_envelope(to_response(
            settings,
            state.max_session_ttl_days,
        )))
        .into_response(),
        Err(error) => system_error_response("auth settings read model is unavailable", error),
    }
}

async fn update_auth_settings(
    State(state): State<AdminAuthSettingsState>,
    scoped: crate::api::admin_sql_subject::SqlScopedAdminSubject,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let subject = scoped.into();
    let request = match parse_json_body::<AdminAuthSettingsUpdateRequest>(&body, "auth settings") {
        Ok(request) => request,
        Err(message) => return bad_request(message),
    };
    let current = match state
        .store
        .get_auth_settings(GetAdminAuthSettingsQuery { subject })
        .await
    {
        Ok(settings) => settings,
        Err(error) => {
            return system_error_response("auth settings read model is unavailable", error);
        }
    };
    let settings = match merge_update_request(state.max_session_ttl_days, current, request) {
        Ok(settings) => settings,
        Err(message) => return bad_request(message),
    };
    let command = match build_update_command(state.clone(), &headers, subject, settings) {
        Ok(command) => command,
        Err(error) => return command_error_response(error, "auth settings command is invalid"),
    };

    match state.store.update_auth_settings(command).await {
        Ok(settings) => Json(success_envelope(to_response(
            settings,
            state.max_session_ttl_days,
        )))
        .into_response(),
        Err(error) => system_error_response("auth settings command store is unavailable", error),
    }
}

fn merge_update_request(
    max_session_ttl_days: u32,
    mut current: AdminAuthSettings,
    request: AdminAuthSettingsUpdateRequest,
) -> Result<AdminAuthSettings, String> {
    if let Some(value) = request.left_rail_mode {
        current.left_rail_mode = normalize_enum(
            &value,
            "leftRailMode",
            &["auto", "highlights-only", "qr-only"],
        )?;
    }
    if let Some(value) = request.login_methods {
        current.login_methods = normalize_enum_array(
            value,
            "loginMethods",
            &["password", "emailCode", "phoneCode", "sessionBridge"],
            8,
            false,
        )?;
    }
    if let Some(value) = request.oauth_login_enabled {
        current.oauth_login_enabled = value;
    }
    if let Some(value) = request.oauth_providers {
        current.oauth_providers = normalize_oauth_providers(value)?;
    }
    if let Some(value) = request.oauth_region {
        current.oauth_region = normalize_enum(&value, "oauthRegion", &["mainland", "overseas"])?;
    }
    if let Some(value) = request.qr_login_enabled {
        current.qr_login_enabled = value;
    }
    if let Some(value) = request.qr_login_type {
        current.qr_login_type = normalize_qr_login_type(&value)?;
    }
    if let Some(value) = request.session_ttl_days {
        current.session_ttl_days = normalize_session_ttl_days(value, max_session_ttl_days)?;
    }
    if let Some(value) = request.recovery_methods {
        current.recovery_methods =
            normalize_enum_array(value, "recoveryMethods", &["email", "phone"], 4, true)?;
    }
    if let Some(value) = request.register_methods {
        current.register_methods = normalize_enum_array(
            value,
            "registerMethods",
            &["username", "email", "phone"],
            4,
            true,
        )?;
    }
    if let Some(value) = request.verification_policy {
        current.verification_policy = merge_verification_policy(current.verification_policy, value);
    }
    if let Some(value) = request.invite_code_policy {
        current.invite_code_policy = merge_invite_code_policy(current.invite_code_policy, value);
    }
    if let Some(value) = request.account_scope_policy {
        current.account_scope_policy =
            merge_account_scope_policy(current.account_scope_policy, value);
    }
    if let Some(value) = request.wechat {
        current.wechat = merge_wechat_settings(current.wechat, value)?;
    }
    // Validate the channel/association pair on the merged state before the
    // snapshot self-heals: an operator who selects a WeChat channel without
    // associating an account gets a precise error instead of a silent fallback
    // to the URL channel.
    validate_qr_login_channel_association(&current)?;
    // A policy that disables every account type would make the login page
    // unreachable. Reject it precisely instead of silently re-enabling the
    // personal channel behind the operator's back.
    if !current.account_scope_policy.any_login_enabled() {
        return Err(
            "accountScopePolicy must enable at least one of personal login or enterprise login"
                .to_owned(),
        );
    }
    Ok(current.normalized())
}

fn merge_verification_policy(
    mut current: AdminAuthVerificationPolicy,
    request: AdminAuthVerificationPolicyUpdateRequest,
) -> AdminAuthVerificationPolicy {
    if let Some(value) = request.email_code_login_enabled {
        current.email_code_login_enabled = value;
    }
    if let Some(value) = request.email_registration_verification_required {
        current.email_registration_verification_required = value;
    }
    if let Some(value) = request.phone_code_login_enabled {
        current.phone_code_login_enabled = value;
    }
    if let Some(value) = request.phone_registration_verification_required {
        current.phone_registration_verification_required = value;
    }
    current
}

fn merge_invite_code_policy(
    mut current: AdminAuthInviteCodePolicy,
    request: AdminAuthInviteCodePolicyUpdateRequest,
) -> AdminAuthInviteCodePolicy {
    if let Some(value) = request.register_required {
        current.register_required = value;
    }
    if let Some(value) = request.login_required {
        current.login_required = value;
    }
    current
}

fn merge_account_scope_policy(
    mut current: AdminAuthAccountScopePolicy,
    request: AdminAuthAccountScopePolicyUpdateRequest,
) -> AdminAuthAccountScopePolicy {
    if let Some(value) = request.personal_login_enabled {
        current.personal_login_enabled = value;
    }
    if let Some(value) = request.enterprise_login_enabled {
        current.enterprise_login_enabled = value;
    }
    if let Some(value) = request.personal_registration_enabled {
        current.personal_registration_enabled = value;
    }
    if let Some(value) = request.enterprise_registration_enabled {
        current.enterprise_registration_enabled = value;
    }
    current
}

fn normalize_enum(value: &str, field_name: &str, allowed: &[&str]) -> Result<String, String> {
    let value = value.trim();
    if allowed.contains(&value) {
        Ok(value.to_owned())
    } else {
        Err(format!(
            "{field_name} must be one of {}",
            allowed.join(", ")
        ))
    }
}

fn normalize_enum_array(
    values: Vec<String>,
    field_name: &str,
    allowed: &[&str],
    max_items: usize,
    allow_empty: bool,
) -> Result<Vec<String>, String> {
    if values.is_empty() {
        return if allow_empty {
            Ok(Vec::new())
        } else {
            Err(format!("{field_name} must include at least one item"))
        };
    }
    if values.len() > max_items {
        return Err(format!(
            "{field_name} must include at most {max_items} items"
        ));
    }
    let mut normalized = Vec::new();
    for value in values {
        let value = normalize_enum(&value, field_name, allowed)?;
        if !normalized.contains(&value) {
            normalized.push(value);
        }
    }
    if normalized.is_empty() && !allow_empty {
        return Err(format!("{field_name} must include at least one valid item"));
    }
    Ok(normalized)
}

fn normalize_oauth_providers(values: Vec<String>) -> Result<Vec<String>, String> {
    if values.len() > 16 {
        return Err("oauthProviders must include at most 16 items".to_owned());
    }
    let mut normalized = Vec::new();
    for value in values {
        let value = value.trim();
        if value.is_empty() {
            continue;
        }
        if value.chars().count() > 64
            || !value
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-')
        {
            return Err(
                "oauthProviders items must be 64 characters or fewer and use letters, digits, underscore, or hyphen"
                    .to_owned(),
            );
        }
        let value = value.to_owned();
        if !normalized.contains(&value) {
            normalized.push(value);
        }
    }
    Ok(normalized)
}

fn normalize_qr_login_type(value: &str) -> Result<String, String> {
    match value.trim() {
        "web" | "sdkwork_app" | "sdkwork-app" | "mobile_app" => Ok("web".to_owned()),
        "official" | "wechat_official_account" | "official_account" | "wechat-official" => {
            Ok("official".to_owned())
        }
        "mini" | "wechat_mini_program" | "miniapp" | "wechat-mini-program" => Ok("mini".to_owned()),
        _ => Err("qrLoginType must be one of web, official, mini".to_owned()),
    }
}

fn normalize_session_ttl_days(value: u32, max_session_ttl_days: u32) -> Result<u32, String> {
    if !(MIN_AUTH_SESSION_TTL_DAYS..=max_session_ttl_days).contains(&value) {
        return Err(format!(
            "sessionTtlDays must be between {MIN_AUTH_SESSION_TTL_DAYS} and {max_session_ttl_days}"
        ));
    }
    Ok(value)
}

/// A WeChat QR channel must resolve to an associated OAuth account.
///
/// The URL channel always resolves, and a disabled QR surface may keep a
/// half-configured channel while the operator switches it off first.
fn validate_qr_login_channel_association(settings: &AdminAuthSettings) -> Result<(), String> {
    if !settings.qr_login_enabled {
        return Ok(());
    }
    match settings.qr_login_type.as_str() {
        "official" if settings.wechat.official_account.is_none() => Err(
            "wechat.officialAccount is required when official QR login is enabled".to_owned(),
        ),
        "mini" if settings.wechat.mini_program.is_none() => Err(
            "wechat.miniProgram is required when mini QR login is enabled".to_owned(),
        ),
        _ => Ok(()),
    }
}

fn merge_wechat_settings(
    mut current: AdminAuthWechatSettings,
    request: AdminAuthWechatUpdateRequest,
) -> Result<AdminAuthWechatSettings, String> {
    if let Some(value) = request.web_login_origin {
        current.web_login_origin =
            normalize_optional_http_origin("wechat.webLoginOrigin", Some(&value))?;
    }
    if let Some(account) = request.official_account {
        current.official_account = account.map(normalize_official_account).transpose()?;
    }
    if let Some(mini) = request.mini_program {
        current.mini_program = mini.map(normalize_mini_program).transpose()?;
    }
    Ok(current)
}

fn normalize_official_account(
    value: AdminAuthWechatOfficialAccountRequest,
) -> Result<AdminAuthWechatOfficialAccount, String> {
    let account_id = normalize_account_id("wechat.officialAccount.accountId", &value.account_id)?;
    let app_id = normalize_optional_identifier(
        "wechat.officialAccount.appId",
        value.app_id.as_deref(),
        64,
    )?;
    // The association is a reference: the label is a display snapshot, so a
    // caller that omits it still stores the AppID (or the account id) rather
    // than an unbrowsable row.
    let display_name = match trimmed_optional(value.display_name.as_deref()) {
        Some(name) => normalize_required_text("wechat.officialAccount.displayName", name, 64)?,
        None if !app_id.is_empty() => app_id.clone(),
        None => account_id.clone(),
    };
    Ok(AdminAuthWechatOfficialAccount {
        account_id,
        display_name,
        app_id,
        original_id: normalize_optional_identifier(
            "wechat.officialAccount.originalId",
            value.original_id.as_deref(),
            64,
        )?,
        scene: normalize_optional_identifier(
            "wechat.officialAccount.scene",
            value.scene.as_deref(),
            64,
        )?,
    })
}

fn normalize_mini_program(
    value: AdminAuthWechatMiniProgramRequest,
) -> Result<AdminAuthWechatMiniProgram, String> {
    let account_id = normalize_account_id("wechat.miniProgram.accountId", &value.account_id)?;
    let app_id = normalize_optional_identifier(
        "wechat.miniProgram.appId",
        value.app_id.as_deref(),
        64,
    )?;
    let display_name = match trimmed_optional(value.display_name.as_deref()) {
        Some(name) => normalize_required_text("wechat.miniProgram.displayName", name, 64)?,
        None if !app_id.is_empty() => app_id.clone(),
        None => account_id.clone(),
    };
    Ok(AdminAuthWechatMiniProgram {
        account_id,
        display_name,
        app_id,
        path: normalize_mini_program_path(
            "wechat.miniProgram.path",
            trimmed_optional(value.path.as_deref()).unwrap_or("pages/login/index"),
        )?,
        env: normalize_enum(
            value.env.as_deref().unwrap_or("release"),
            "wechat.miniProgram.env",
            &["release", "trial", "develop"],
        )?,
    })
}

/// The IAM resource-account id is an int64 rendered as a decimal string.
fn normalize_account_id(field_name: &str, value: &str) -> Result<String, String> {
    let value = value.trim();
    if value.is_empty()
        || value.len() > 20
        || !value.bytes().all(|byte| byte.is_ascii_digit())
    {
        return Err(format!(
            "{field_name} must be a decimal OAuth resource account id"
        ));
    }
    Ok(value.to_owned())
}

fn trimmed_optional(value: Option<&str>) -> Option<&str> {
    value.map(str::trim).filter(|value| !value.is_empty())
}

fn normalize_required_text(
    field_name: &str,
    value: &str,
    max_len: usize,
) -> Result<String, String> {
    let value = value.trim();
    if value.is_empty() {
        return Err(format!("{field_name} must not be empty"));
    }
    if value.chars().count() > max_len {
        return Err(format!("{field_name} must be at most {max_len} characters"));
    }
    Ok(value.to_owned())
}

fn normalize_identifier(field_name: &str, value: &str, max_len: usize) -> Result<String, String> {
    let value = normalize_required_text(field_name, value, max_len)?;
    if !value
        .bytes()
        .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-')
    {
        return Err(format!(
            "{field_name} must use letters, digits, underscore, or hyphen"
        ));
    }
    Ok(value)
}

fn normalize_optional_identifier(
    field_name: &str,
    value: Option<&str>,
    max_len: usize,
) -> Result<String, String> {
    let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(String::new());
    };
    normalize_identifier(field_name, value, max_len)
}

/// An http(s) origin is scheme plus authority only: the login path and query
/// are composed by the auth service, so a caller that submits a full URL or an
/// origin with a path is rejected instead of being silently truncated.
fn normalize_optional_http_origin(
    field_name: &str,
    value: Option<&str>,
) -> Result<String, String> {
    let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(String::new());
    };
    let value = value.trim_end_matches('/');
    if value.chars().count() > 255 {
        return Err(format!("{field_name} must be at most 255 characters"));
    }
    if !value.bytes().all(|byte| (0x21..=0x7e).contains(&byte)) {
        return Err(format!(
            "{field_name} must contain only visible ASCII characters"
        ));
    }
    let authority = value
        .strip_prefix("https://")
        .or_else(|| value.strip_prefix("http://"));
    let Some(authority) = authority else {
        return Err(format!("{field_name} must start with https:// or http://"));
    };
    if authority.is_empty()
        || authority.contains('/')
        || authority.contains('?')
        || authority.contains('#')
        || authority.contains('@')
    {
        return Err(format!(
            "{field_name} must be an http(s) origin without a path, query, or fragment"
        ));
    }
    Ok(value.to_owned())
}

fn normalize_mini_program_path(field_name: &str, value: &str) -> Result<String, String> {
    let value = normalize_required_text(field_name, value, 128)?;
    if value.starts_with('/') {
        return Err(format!("{field_name} must not start with /"));
    }
    if value.contains('?') || value.contains('#') {
        return Err(format!("{field_name} must not include query or fragment"));
    }
    if !value.bytes().all(|byte| {
        byte.is_ascii_alphanumeric()
            || matches!(
                byte,
                b'_' | b'-' | b'.' | b'/' | b'!' | b'~' | b'*' | b'\'' | b'(' | b')'
            )
    }) {
        return Err(format!("{field_name} contains unsupported characters"));
    }
    Ok(value)
}

fn build_update_command(
    state: AdminAuthSettingsState,
    _headers: &HeaderMap,
    subject: AdminAuthSettingsSubject,
    settings: AdminAuthSettings,
) -> Result<UpdateAdminAuthSettingsCommand, ApiCommandError> {
    Ok(UpdateAdminAuthSettingsCommand {
        subject,
        audit_log_uuid: generate_entity_uuid(&state)?,
        config_snapshot_uuid: generate_entity_uuid(&state)?,
        settings,
        request_id: generate_server_request_id().map_err(request_id_error)?,
        requested_at: current_timestamp_string(),
    })
}

fn generate_entity_uuid(state: &AdminAuthSettingsState) -> Result<String, ApiCommandError> {
    state
        .entity_uuid_generator
        .generate_entity_uuid()
        .map_err(ApiCommandError::System)
}

fn to_response(
    settings: AdminAuthSettings,
    max_session_ttl_days: u32,
) -> AdminAuthSettingsResponse {
    AdminAuthSettingsResponse {
        left_rail_mode: settings.left_rail_mode,
        login_methods: settings.login_methods,
        oauth_login_enabled: settings.oauth_login_enabled,
        oauth_providers: settings.oauth_providers,
        oauth_region: settings.oauth_region,
        qr_login_enabled: settings.qr_login_enabled,
        qr_login_type: settings.qr_login_type,
        session_ttl_days: settings.session_ttl_days,
        session_ttl_days_max: max_session_ttl_days,
        recovery_methods: settings.recovery_methods,
        register_methods: settings.register_methods,
        verification_policy: AdminAuthVerificationPolicyResponse {
            email_code_login_enabled: settings.verification_policy.email_code_login_enabled,
            email_registration_verification_required: settings
                .verification_policy
                .email_registration_verification_required,
            phone_code_login_enabled: settings.verification_policy.phone_code_login_enabled,
            phone_registration_verification_required: settings
                .verification_policy
                .phone_registration_verification_required,
        },
        invite_code_policy: AdminAuthInviteCodePolicyResponse {
            register_required: settings.invite_code_policy.register_required,
            login_required: settings.invite_code_policy.login_required,
        },
        account_scope_policy: AdminAuthAccountScopePolicyResponse {
            personal_login_enabled: settings.account_scope_policy.personal_login_enabled,
            enterprise_login_enabled: settings.account_scope_policy.enterprise_login_enabled,
            personal_registration_enabled: settings
                .account_scope_policy
                .personal_registration_enabled,
            enterprise_registration_enabled: settings
                .account_scope_policy
                .enterprise_registration_enabled,
        },
        wechat: to_wechat_response(settings.wechat),
    }
}

fn to_wechat_response(settings: AdminAuthWechatSettings) -> AdminAuthWechatResponse {
    AdminAuthWechatResponse {
        web_login_origin: settings.web_login_origin,
        official_account: settings.official_account.map(|item| {
            AdminAuthWechatOfficialAccountResponse {
                account_id: item.account_id,
                display_name: item.display_name,
                app_id: item.app_id,
                original_id: item.original_id,
                scene: item.scene,
            }
        }),
        mini_program: settings
            .mini_program
            .map(|item| AdminAuthWechatMiniProgramResponse {
                account_id: item.account_id,
                display_name: item.display_name,
                app_id: item.app_id,
                path: item.path,
                env: item.env,
            }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn merge_update_request_accepts_username_registration_and_disabled_flows() {
        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
            "registerMethods": ["username"],
            "recoveryMethods": []
        }))
        .unwrap();

        let settings = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap();

        assert_eq!(vec!["username".to_owned()], settings.register_methods);
        assert!(settings.recovery_methods.is_empty());
    }

    #[test]
    fn merge_update_request_merges_invite_code_policy_partial() {
        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
            "inviteCodePolicy": {
                "registerRequired": true
            }
        }))
        .unwrap();

        let settings = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap();

        assert!(settings.invite_code_policy.register_required);
        assert!(!settings.invite_code_policy.login_required);
    }

    #[test]
    fn merge_update_request_defaults_login_ttl_to_thirty_days() {
        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({})).unwrap();

        let settings = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap();

        assert_eq!(30, settings.session_ttl_days);
    }

    #[test]
    fn merge_update_request_accepts_valid_login_ttl() {
        for days in [1, 7, 30] {
            let request: AdminAuthSettingsUpdateRequest =
                serde_json::from_value(json!({ "sessionTtlDays": days })).unwrap();

            let settings = merge_update_request(
                MAX_AUTH_SESSION_TTL_DAYS,
                AdminAuthSettings::default(),
                request,
            )
            .unwrap();

            assert_eq!(days, settings.session_ttl_days);
        }
    }

    #[test]
    fn merge_update_request_rejects_login_ttl_outside_supported_window() {
        for days in [0, 31, 3_650] {
            let request: AdminAuthSettingsUpdateRequest =
                serde_json::from_value(json!({ "sessionTtlDays": days })).unwrap();

            let error = merge_update_request(
                MAX_AUTH_SESSION_TTL_DAYS,
                AdminAuthSettings::default(),
                request,
            )
            .unwrap_err();

            assert!(
                error.contains("sessionTtlDays must be between 1 and 30"),
                "unexpected error for {days}: {error}"
            );
        }
    }

    #[test]
    fn response_carries_configured_login_ttl() {
        let settings = AdminAuthSettings {
            session_ttl_days: 7,
            ..AdminAuthSettings::default()
        };

        let response = to_response(settings, MAX_AUTH_SESSION_TTL_DAYS);
        assert_eq!(7, response.session_ttl_days);
        assert_eq!(MAX_AUTH_SESSION_TTL_DAYS, response.session_ttl_days_max);
    }

    #[test]
    fn configured_verifier_max_bounds_the_accepted_login_ttl() {
        let request: AdminAuthSettingsUpdateRequest =
            serde_json::from_value(json!({ "sessionTtlDays": 8 })).unwrap();

        let error = merge_update_request(7, AdminAuthSettings::default(), request).unwrap_err();

        assert!(error.contains("sessionTtlDays must be between 1 and 7"));
    }

    #[test]
    fn merge_update_request_accepts_wechat_account_associations() {
        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
            "qrLoginEnabled": true,
            "qrLoginType": "official",
            "wechat": {
                "webLoginOrigin": "https://cloudrouter.example.com/",
                "officialAccount": {
                    "accountId": "1000000000000000001",
                    "displayName": "Main OA",
                    "appId": "wx1234567890abcdef",
                    "originalId": "gh_123456",
                    "scene": "login"
                },
                "miniProgram": {
                    "accountId": "1000000000000000002",
                    "displayName": "Main Mini",
                    "appId": "wxabcdef1234567890",
                    "path": "pages/auth/login",
                    "env": "release"
                }
            }
        }))
        .unwrap();

        let settings = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap();

        assert_eq!("official", settings.qr_login_type);
        assert!(settings.qr_login_enabled);
        assert_eq!(
            "https://cloudrouter.example.com",
            settings.wechat.web_login_origin
        );
        let official = settings.wechat.official_account.expect("official association");
        assert_eq!("1000000000000000001", official.account_id);
        assert_eq!("Main OA", official.display_name);
        assert_eq!("gh_123456", official.original_id);
        let mini = settings.wechat.mini_program.expect("mini association");
        assert_eq!("1000000000000000002", mini.account_id);
        assert_eq!("pages/auth/login", mini.path);
        assert_eq!("release", mini.env);
    }

    #[test]
    fn merge_update_request_rejects_wechat_channel_without_association() {
        for (qr_login_type, expected) in [
            ("official", "wechat.officialAccount"),
            ("mini", "wechat.miniProgram"),
        ] {
            let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
                "qrLoginEnabled": true,
                "qrLoginType": qr_login_type,
            }))
            .unwrap();

            let error = merge_update_request(
                MAX_AUTH_SESSION_TTL_DAYS,
                AdminAuthSettings::default(),
                request,
            )
            .unwrap_err();

            assert!(
                error.contains(expected),
                "unexpected error for {qr_login_type}: {error}"
            );
        }
    }

    #[test]
    fn merge_update_request_rejects_mini_path_with_leading_slash_or_query() {
        for path in ["/pages/auth/login", "pages/auth/login?qrKey=bad"] {
            let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
                "wechat": {
                    "miniProgram": {
                        "accountId": "1000000000000000002",
                        "displayName": "Main Mini",
                        "appId": "wxabcdef1234567890",
                        "path": path,
                        "env": "release"
                    }
                }
            }))
            .unwrap();

            let error = merge_update_request(
                MAX_AUTH_SESSION_TTL_DAYS,
                AdminAuthSettings::default(),
                request,
            )
            .unwrap_err();
            assert!(error.contains("wechat.miniProgram.path"));
        }
    }

    #[test]
    fn merge_update_request_clears_association_with_explicit_null() {
        let mut current = AdminAuthSettings::default();
        current.wechat.official_account = Some(AdminAuthWechatOfficialAccount {
            account_id: "1000000000000000001".to_owned(),
            display_name: "Main OA".to_owned(),
            app_id: "wx1234567890abcdef".to_owned(),
            original_id: String::new(),
            scene: String::new(),
        });

        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
            "wechat": { "officialAccount": null }
        }))
        .unwrap();

        let settings = merge_update_request(MAX_AUTH_SESSION_TTL_DAYS, current, request).unwrap();

        assert!(settings.wechat.official_account.is_none());
    }

    #[test]
    fn merge_update_request_keeps_association_when_wechat_field_is_omitted() {
        let mut current = AdminAuthSettings::default();
        current.wechat.mini_program = Some(AdminAuthWechatMiniProgram {
            account_id: "1000000000000000002".to_owned(),
            display_name: "Main Mini".to_owned(),
            app_id: "wxabcdef1234567890".to_owned(),
            path: "pages/auth/login".to_owned(),
            env: "release".to_owned(),
        });

        let request: AdminAuthSettingsUpdateRequest =
            serde_json::from_value(json!({ "sessionTtlDays": 7 })).unwrap();

        let settings = merge_update_request(MAX_AUTH_SESSION_TTL_DAYS, current, request).unwrap();

        assert!(settings.wechat.mini_program.is_some());
    }

    #[test]
    fn merge_update_request_rejects_non_decimal_account_id() {
        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
            "wechat": {
                "officialAccount": {
                    "accountId": "oa-main",
                    "displayName": "Main OA",
                    "appId": "wx1234567890abcdef"
                }
            }
        }))
        .unwrap();

        let error = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap_err();

        assert!(error.contains("wechat.officialAccount.accountId"));
    }

    #[test]
    fn merge_update_request_rejects_a_path_or_non_http_url_channel_origin() {
        for origin in [
            "https://cloudrouter.example.com/auth/login",
            "ftp://cloudrouter.example.com",
            "https://user@cloudrouter.example.com",
            "https://cloudrouter.example.com?x=1",
        ] {
            let request: AdminAuthSettingsUpdateRequest =
                serde_json::from_value(json!({ "wechat": { "webLoginOrigin": origin } }))
                    .unwrap();

            let error = merge_update_request(
                MAX_AUTH_SESSION_TTL_DAYS,
                AdminAuthSettings::default(),
                request,
            )
            .unwrap_err();

            assert!(
                error.contains("wechat.webLoginOrigin"),
                "unexpected error for {origin}: {error}"
            );
        }
    }

    #[test]
    fn url_channel_origin_may_be_empty_or_an_http_origin() {
        for (origin, expected) in [
            ("", ""),
            ("http://127.0.0.1:4734/", "http://127.0.0.1:4734"),
            ("https://router.sdkwork.com", "https://router.sdkwork.com"),
        ] {
            let request: AdminAuthSettingsUpdateRequest =
                serde_json::from_value(json!({ "wechat": { "webLoginOrigin": origin } }))
                    .unwrap();

            let settings = merge_update_request(
                MAX_AUTH_SESSION_TTL_DAYS,
                AdminAuthSettings::default(),
                request,
            )
            .unwrap();

            assert_eq!(expected, settings.wechat.web_login_origin);
        }
    }

    #[test]
    fn disabling_qr_login_allows_an_unassociated_wechat_channel() {
        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
            "qrLoginEnabled": false,
            "qrLoginType": "official"
        }))
        .unwrap();

        let settings = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap();

        assert!(!settings.qr_login_enabled);
        // The snapshot self-heals to a channel the deployment can serve.
        assert_eq!("web", settings.qr_login_type);
    }
}
