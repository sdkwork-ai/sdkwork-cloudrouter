use std::collections::BTreeMap;
use std::net::IpAddr;
use std::sync::Arc;

use crate::api::app_sql_subject::{RequiredAppSqlScopedSubject, SqlScopedSubject};
use axum::extract::{Path, Query, State};
use axum::http::HeaderMap;
use axum::response::{IntoResponse, Response};
use axum::routing::{get, patch, post};
use axum::{Json, Router};
use sdkwork_web_chain::ChainPolicy;
use serde::{Deserialize, Serialize};

use crate::api::request_id::{generate_server_request_id, RequestIdError};
use crate::api::response::{
    json_created_response, json_success_list_response, no_content_response,
    normalize_list_search_query, offset_page_info, parse_offset_list_query, problem_from_wire_code,
    success_envelope,
};
use crate::application::{validate_chain_policy, ApiKeySecretGenerator, ApiKeySecretHasher};
use crate::domain::{
    select_default_account_group_for_subject, DecimalValue, DomainError, GatewayAccessPolicy,
    GatewayApiKey, QuotaPolicy, UpstreamAccountGroup, DEFAULT_ACCOUNT_GROUP_CODE,
};
use crate::ports::{
    AccountGroupBindingInput, AdminChainPolicyStore, AdminChainPolicySubject,
    CreateGatewayApiKeyCommand, DeleteGatewayApiKeyCommand,
    EnsureDefaultUpstreamAccountGroupCommand, GatewayApiKeyCommandStore,
    GatewayApiKeyManagementReadStore, GatewayApiKeyManagementSnapshot, ListGatewayApiKeysQuery,
    RevealGatewayApiKeySecretCommand, RevealGatewayApiKeySecretOutcome, UpdateGatewayApiKeyCommand,
    UpsertChainPolicyCommand, ADMIN_CHAIN_POLICY_SCOPE_API_KEY,
};
use sdkwork_utils_rust::datetime::current_timestamp_string;

/// Seeded default account group code, sourced from the canonical selection
/// module so the group created here is exactly the one auth-token sessions fall
/// back to (`domain::select_default_account_group_for_subject`).
const DEFAULT_ACCOUNT_GROUP: &str = DEFAULT_ACCOUNT_GROUP_CODE;

#[derive(Debug, Default, Deserialize)]
#[serde(deny_unknown_fields)]
struct AppApiKeyListQueryRequest {
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<String>,
}
const DEFAULT_ACCOUNT_GROUP_NAME: &str = "Default";
const DEFAULT_PRICING_PLAN_CODE: &str = "standard";
const UNRESTRICTED_MODALITIES: [&str; 5] = ["text", "image", "video", "audio", "music"];
const HASH_ALG_HMAC_SHA256: &str = "HMAC_SHA256";
const SECRET_VERSION: i64 = 1;
const IDEMPOTENCY_KEY_HEADER: &str = "Idempotency-Key";
/// Per-key group binding routing strategies; `price_first` is the default.
const BINDING_STRATEGY_PRICE_FIRST: &str = "price_first";
const BINDING_STRATEGY_WEIGHTED: &str = "weighted";
const BINDING_STRATEGY_QUALITY_FIRST: &str = "quality_first";
const BINDING_DEFAULT_WEIGHT: i32 = 100;
const BINDING_MAX_WEIGHT: i32 = 10000;

struct AppApiKeyState {
    read_store: Arc<dyn GatewayApiKeyManagementReadStore + Send + Sync>,
    command_store: Arc<dyn GatewayApiKeyCommandStore + Send + Sync>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    secret_generator: Arc<dyn ApiKeySecretGenerator + Send + Sync>,
    /// Optional call-chain policy store enabling per-API-key chain config
    /// (concurrency limits, IP lists) from the console surface.
    chain_policy_store: Option<Arc<dyn AdminChainPolicyStore + Send + Sync>>,
}

impl Clone for AppApiKeyState {
    fn clone(&self) -> Self {
        Self {
            read_store: Arc::clone(&self.read_store),
            command_store: Arc::clone(&self.command_store),
            api_key_hasher: Arc::clone(&self.api_key_hasher),
            secret_generator: Arc::clone(&self.secret_generator),
            chain_policy_store: self.chain_policy_store.clone(),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppApiKeyCreateResponse {
    item: AppApiKeyItemResponse,
    raw_key: String,
}

// The create response intentionally carries the one-time raw gateway key.
// Debug is hand-written (not derived) so a future `tracing::debug!(?response)`
// can never leak the secret into logs or traces.
impl std::fmt::Debug for AppApiKeyCreateResponse {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("AppApiKeyCreateResponse")
            .field("item", &self.item)
            .field("raw_key", &"<redacted>")
            .finish()
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppApiKeyUpdateResponse {
    item: AppApiKeyItemResponse,
}

/// Explicit, audited disclose of one key's plaintext to its owner. The
/// plaintext lives only at the top level, never on the metadata item.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppApiKeyRevealResponse {
    item: AppApiKeyItemResponse,
    raw_key: String,
}

impl std::fmt::Debug for AppApiKeyRevealResponse {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("AppApiKeyRevealResponse")
            .field("item", &self.item)
            .field("raw_key", &"<redacted>")
            .finish()
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppApiKeyDeleteResponse {
    id: String,
    deleted: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppApiKeyItemResponse {
    id: String,
    name: String,
    masked_key: String,
    account_group: String,
    account_group_name: String,
    account_groups: Vec<String>,
    group_bindings: Vec<AppApiKeyGroupBindingResponse>,
    rate: Option<String>,
    quota: String,
    used_quota: String,
    modalities: Vec<String>,
    ip_limit: String,
    created: String,
    expires: String,
    status: &'static str,
    default_for_runtime: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppApiKeyGroupBindingResponse {
    account_group: String,
    routing_strategy: String,
    weight: i32,
    priority: i32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct GroupRoutingPolicy {
    account_group: Option<String>,
    routing_strategy: Option<String>,
    weight: Option<i32>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppApiKeyCreateRequest {
    name: Option<String>,
    account_group: Option<String>,
    account_group_id: Option<i64>,
    /// Per-API-key call-chain policy applied at creation time.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    chain: Option<ChainPolicy>,
    /// Route binding group codes (binding_role='route'); the first entry is
    /// also the default group. Replaces `account_group`/`account_group_id`
    /// when provided.
    account_groups: Option<Vec<String>>,
    /// Per-bound-group routing policies. Each entry must reference a code
    /// listed in `account_groups`; missing entries default to
    /// `price_first`/weight 100.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    group_routing_policies: Option<Vec<GroupRoutingPolicy>>,
    quota: Option<String>,
    is_unlimited_quota: Option<bool>,
    modalities: Option<Vec<String>>,
    ip_limit: Option<String>,
    expires: Option<String>,
    default_for_runtime: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppApiKeyUpdateRequest {
    name: Option<String>,
    account_group: Option<String>,
    account_group_id: Option<i64>,
    /// Route binding group codes; `Some` replaces all route bindings
    /// (first entry becomes the default group). Replaces
    /// `account_group`/`account_group_id` when provided.
    account_groups: Option<Vec<String>>,
    /// Per-bound-group routing policies. Each entry must reference a code
    /// listed in `account_groups`; missing entries default to
    /// `price_first`/weight 100.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    group_routing_policies: Option<Vec<GroupRoutingPolicy>>,
    quota: Option<String>,
    is_unlimited_quota: Option<bool>,
    modalities: Option<Vec<String>>,
    ip_limit: Option<String>,
    expires: Option<String>,
    default_for_runtime: Option<bool>,
    /// Per-API-key call-chain policy (concurrency limits, IP allow/deny
    /// lists, stage switches). `Some` upserts the key's chain policy row;
    /// `None` leaves it unchanged.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    chain: Option<ChainPolicy>,
}

pub fn app_api_key_router_with_read_store_and_command_store(
    read_store: Arc<dyn GatewayApiKeyManagementReadStore + Send + Sync>,
    command_store: Arc<dyn GatewayApiKeyCommandStore + Send + Sync>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    secret_generator: Arc<dyn ApiKeySecretGenerator + Send + Sync>,
    chain_policy_store: Option<Arc<dyn AdminChainPolicyStore + Send + Sync>>,
) -> Router {
    Router::new()
        .route("/app/v3/api/iam/api_keys", get(fetch_keys).post(create_key))
        .route(
            "/app/v3/api/iam/api_keys/{api_key_id}",
            patch(update_key).delete(delete_key),
        )
        .route(
            "/app/v3/api/iam/api_keys/{api_key_id}/reveal",
            post(reveal_key),
        )
        .with_state(AppApiKeyState {
            read_store,
            command_store,
            api_key_hasher,
            secret_generator,
            chain_policy_store,
        })
}

async fn fetch_keys(
    State(state): State<AppApiKeyState>,
    RequiredAppSqlScopedSubject(scope): RequiredAppSqlScopedSubject,
    Query(request): Query<AppApiKeyListQueryRequest>,
) -> Response {
    let query = match build_api_key_list_query(scope, request) {
        Ok(query) => query,
        Err(message) => {
            return problem_from_wire_code("4001", message).into_response();
        }
    };
    let tenant_id = query.tenant_id;
    let organization_id = query.organization_id;
    let user_id = query.user_id;
    match state.read_store.list_gateway_api_keys(query).await {
        Ok(page) => {
            let snapshot = match state
                .read_store
                .load_gateway_api_key_management_snapshot()
                .await
            {
                Ok(snapshot) => snapshot.for_subject(tenant_id, organization_id, user_id),
                Err(error) => {
                    return api_key_store_error(error);
                }
            };
            let used_quotas = match state
                .read_store
                .load_api_key_used_quotas(tenant_id, organization_id, user_id)
                .await
            {
                Ok(rows) => used_quota_lookup(rows),
                Err(error) => return api_key_store_error(error),
            };
            json_success_list_response(
                None,
                page.items
                    .into_iter()
                    .map(|api_key| to_item_response(&snapshot, api_key, &used_quotas))
                    .collect(),
                offset_page_info(page.page_no, page.page_size, page.total),
            )
        }
        Err(error) => api_key_store_error(error),
    }
}

fn build_api_key_list_query(
    scope: SqlScopedSubject,
    request: AppApiKeyListQueryRequest,
) -> Result<ListGatewayApiKeysQuery, String> {
    let pagination = parse_offset_list_query(request.page, request.page_size)?;
    Ok(ListGatewayApiKeysQuery {
        tenant_id: scope.tenant_id,
        organization_id: scope.organization_id,
        user_id: scope.user_id,
        page_no: pagination.page_no,
        page_size: pagination.page_size,
        offset: pagination.offset,
        q: normalize_list_search_query(request.q, "q")?,
    })
}

fn system_key_error(message: String) -> Response {
    tracing::error!(error = %message, "app api key operation failed");
    problem_from_wire_code("5000", "An internal error occurred").into_response()
}

fn api_key_store_error(error: impl std::fmt::Display) -> Response {
    tracing::error!(error = %error, "app api key read model load failed");
    problem_from_wire_code("5000", "An internal error occurred").into_response()
}

async fn create_key(
    State(state): State<AppApiKeyState>,
    RequiredAppSqlScopedSubject(scope): RequiredAppSqlScopedSubject,
    headers: HeaderMap,
    Json(request): Json<AppApiKeyCreateRequest>,
) -> Response {
    match create_key_inner(state, scope, headers, request).await {
        Ok(response) => json_created_response(None, response),
        Err(AppApiKeyCreateError::BadRequest(message)) => {
            problem_from_wire_code("4001", message).into_response()
        }
        Err(AppApiKeyCreateError::System(message)) => system_key_error(message),
        Err(AppApiKeyCreateError::Conflict(message)) => {
            problem_from_wire_code("4090", message).into_response()
        }
        Err(AppApiKeyCreateError::NotFound(message)) => {
            problem_from_wire_code("4040", message).into_response()
        }
        Err(AppApiKeyCreateError::RateLimited(message)) => {
            problem_from_wire_code("rate_limited", message).into_response()
        }
    }
}

async fn update_key(
    State(state): State<AppApiKeyState>,
    RequiredAppSqlScopedSubject(scope): RequiredAppSqlScopedSubject,
    headers: HeaderMap,
    Path(api_key_id): Path<i64>,
    Json(request): Json<AppApiKeyUpdateRequest>,
) -> Response {
    match update_key_inner(state, scope, headers, api_key_id, request).await {
        Ok(response) => Json(success_envelope(response)).into_response(),
        Err(AppApiKeyCreateError::BadRequest(message)) => {
            problem_from_wire_code("4001", message).into_response()
        }
        Err(AppApiKeyCreateError::System(message)) => system_key_error(message),
        Err(AppApiKeyCreateError::Conflict(message)) => {
            problem_from_wire_code("4090", message).into_response()
        }
        Err(AppApiKeyCreateError::NotFound(message)) => {
            problem_from_wire_code("4040", message).into_response()
        }
        Err(AppApiKeyCreateError::RateLimited(message)) => {
            problem_from_wire_code("rate_limited", message).into_response()
        }
    }
}

async fn delete_key(
    State(state): State<AppApiKeyState>,
    RequiredAppSqlScopedSubject(scope): RequiredAppSqlScopedSubject,
    headers: HeaderMap,
    Path(api_key_id): Path<i64>,
) -> Response {
    match delete_key_inner(state, scope, headers, api_key_id).await {
        Ok(_) => no_content_response(None),
        Err(AppApiKeyCreateError::BadRequest(message)) => {
            problem_from_wire_code("4001", message).into_response()
        }
        Err(AppApiKeyCreateError::System(message)) => system_key_error(message),
        Err(AppApiKeyCreateError::Conflict(message)) => {
            problem_from_wire_code("4090", message).into_response()
        }
        Err(AppApiKeyCreateError::NotFound(message)) => {
            problem_from_wire_code("4040", message).into_response()
        }
        Err(AppApiKeyCreateError::RateLimited(message)) => {
            problem_from_wire_code("rate_limited", message).into_response()
        }
    }
}

/// Explicit owner action: decrypt the stored secret and return it once. Every
/// success writes `ops_audit_log` and stamps `last_revealed_at`; the metadata
/// item never carries the plaintext.
async fn reveal_key(
    State(state): State<AppApiKeyState>,
    RequiredAppSqlScopedSubject(scope): RequiredAppSqlScopedSubject,
    Path(api_key_id): Path<i64>,
) -> Response {
    match reveal_key_inner(state, scope, api_key_id).await {
        Ok(response) => Json(success_envelope(response)).into_response(),
        Err(AppApiKeyCreateError::BadRequest(message)) => {
            problem_from_wire_code("4001", message).into_response()
        }
        Err(AppApiKeyCreateError::System(message)) => system_key_error(message),
        Err(AppApiKeyCreateError::Conflict(message)) => {
            problem_from_wire_code("4090", message).into_response()
        }
        Err(AppApiKeyCreateError::NotFound(message)) => {
            problem_from_wire_code("4040", message).into_response()
        }
        Err(AppApiKeyCreateError::RateLimited(message)) => {
            problem_from_wire_code("rate_limited", message).into_response()
        }
    }
}

async fn reveal_key_inner(
    state: AppApiKeyState,
    subject: SqlScopedSubject,
    api_key_id: i64,
) -> Result<AppApiKeyRevealResponse, AppApiKeyCreateError> {
    let request_id = generate_server_request_id().map_err(app_api_key_request_id_error)?;
    let snapshot = state
        .read_store
        .load_gateway_api_key_management_snapshot()
        .await
        .map_err(system_error)?
        .for_subject(subject.tenant_id, subject.organization_id, subject.user_id);
    let api_key = snapshot
        .find_api_key_for_subject(
            api_key_id,
            subject.tenant_id,
            subject.organization_id,
            subject.user_id,
        )
        .ok_or_else(|| AppApiKeyCreateError::NotFound("api key was not found".to_owned()))?;
    let used_quotas = state
        .read_store
        .load_api_key_used_quotas(subject.tenant_id, subject.organization_id, subject.user_id)
        .await
        .map_err(system_error)?;
    let used_quotas = used_quota_lookup(used_quotas);
    let command = RevealGatewayApiKeySecretCommand {
        audit_log_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        tenant_id: subject.tenant_id,
        organization_id: subject.organization_id,
        user_id: subject.user_id,
        operator_id: subject.operator_id(),
        operator_type: SqlScopedSubject::operator_type(),
        api_key_id,
        requested_at: current_timestamp_string(),
        request_id,
    };
    let raw_key = match state
        .command_store
        .reveal_gateway_api_key_secret(command)
        .await
        .map_err(store_error)?
    {
        RevealGatewayApiKeySecretOutcome::Revealed(raw_key) => raw_key,
        RevealGatewayApiKeySecretOutcome::NotFound => {
            return Err(AppApiKeyCreateError::Conflict(
                "api key has no stored plaintext; create a new key to copy its value".to_owned(),
            ))
        }
        RevealGatewayApiKeySecretOutcome::Throttled => {
            return Err(AppApiKeyCreateError::RateLimited(
                "api key was revealed moments ago; retry in a few seconds".to_owned(),
            ))
        }
    };
    Ok(AppApiKeyRevealResponse {
        item: to_item_response(&snapshot, api_key, &used_quotas),
        raw_key,
    })
}

async fn create_key_inner(
    state: AppApiKeyState,
    subject: SqlScopedSubject,
    headers: HeaderMap,
    request: AppApiKeyCreateRequest,
) -> Result<AppApiKeyCreateResponse, AppApiKeyCreateError> {
    let snapshot = state
        .read_store
        .load_gateway_api_key_management_snapshot()
        .await
        .map_err(system_error)?;
    let mut response_snapshot = snapshot.clone();
    let groups = resolve_groups(&snapshot, &request, subject, &state).await?;
    for group in &groups {
        if snapshot.find_upstream_account_group(group.id).is_none() {
            response_snapshot
                .upstream_account_groups
                .push(group.clone());
        }
    }
    let default_group = groups.first().ok_or_else(|| {
        AppApiKeyCreateError::BadRequest("accountGroups must not be empty".to_owned())
    })?;
    let group_codes = groups
        .iter()
        .map(|group| group.code.clone())
        .collect::<Vec<_>>();
    let binding_policies =
        resolve_group_routing_policies(&group_codes, request.group_routing_policies.as_deref())?;
    let name = normalize_name(request.name.as_deref())?;
    let quota_limit = normalize_quota_limit(&request)?;
    let requested_modalities = normalize_modalities(request.modalities)?;
    let allowed_capabilities = restricted_modalities(&requested_modalities);
    let ip_allowlist = normalize_ip_allowlist(request.ip_limit.as_deref())?;
    let expire_at = normalize_expire_at(request.expires.as_deref())?;
    let idempotency_key = normalize_idempotency_key(&headers)?;
    let request_id = generate_server_request_id().map_err(app_api_key_request_id_error)?;
    let raw_key = state
        .secret_generator
        .generate_api_key_secret()
        .map_err(system_error)?;
    let key_hash = state
        .api_key_hasher
        .hash_secret(&raw_key)
        .map_err(system_error)?;
    let command = CreateGatewayApiKeyCommand {
        api_key_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        access_policy_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        quota_policy_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        audit_log_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        tenant_id: subject.tenant_id,
        organization_id: subject.organization_id,
        user_id: subject.user_id,
        operator_id: subject.operator_id(),
        operator_type: SqlScopedSubject::operator_type(),
        name,
        group_id: default_group.id,
        account_group_bindings: groups
            .iter()
            .enumerate()
            .map(|(index, group)| {
                let (routing_strategy, weight) = binding_policies
                    .get(&group.code)
                    .cloned()
                    .unwrap_or_else(|| {
                        (
                            BINDING_STRATEGY_PRICE_FIRST.to_owned(),
                            BINDING_DEFAULT_WEIGHT,
                        )
                    });
                AccountGroupBindingInput {
                    group_id: group.id,
                    priority: ((index as i32) + 1) * 100,
                    routing_strategy,
                    weight,
                }
            })
            .collect(),
        key_prefix: key_prefix(&raw_key),
        key_display_masked: mask_created_key(&raw_key),
        key_hash,
        raw_key: raw_key.clone(),
        hash_alg: HASH_ALG_HMAC_SHA256.to_owned(),
        secret_version: SECRET_VERSION,
        request_id,
        idempotency_key,
        created_at: current_timestamp_string(),
        expire_at,
        allowed_capabilities,
        ip_allowlist,
        quota_limit,
        default_for_runtime: request.default_for_runtime.unwrap_or(false),
    };

    let created = state
        .command_store
        .create_gateway_api_key(command)
        .await
        .map_err(store_error)?;

    // Per-API-key call-chain policy applied at creation (validated first).
    if let Some(policy) = request.chain {
        validate_chain_policy(&policy).map_err(AppApiKeyCreateError::BadRequest)?;
        if let Some(chain_store) = &state.chain_policy_store {
            chain_store
                .upsert_chain_policy(build_app_chain_policy_command(
                    &state,
                    &subject,
                    created.api_key.id,
                    policy,
                )?)
                .await
                .map_err(|error| {
                    AppApiKeyCreateError::System(format!(
                        "chain policy could not be saved: {}",
                        error.message
                    ))
                })?;
        }
    }

    let response_snapshot = response_snapshot.with_created_api_key(
        created.api_key.clone(),
        created.access_policy,
        created.quota_policy,
    );
    let item = to_created_item_response(&response_snapshot, created.api_key);

    Ok(AppApiKeyCreateResponse { item, raw_key })
}

async fn update_key_inner(
    state: AppApiKeyState,
    subject: SqlScopedSubject,
    _headers: HeaderMap,
    api_key_id: i64,
    request: AppApiKeyUpdateRequest,
) -> Result<AppApiKeyUpdateResponse, AppApiKeyCreateError> {
    let api_key_id = positive_api_key_id(api_key_id)?;
    let snapshot = state
        .read_store
        .load_gateway_api_key_management_snapshot()
        .await
        .map_err(system_error)?;
    let existing = snapshot
        .find_api_key_for_subject(
            api_key_id,
            subject.tenant_id,
            subject.organization_id,
            subject.user_id,
        )
        .ok_or_else(|| AppApiKeyCreateError::BadRequest("api key is not available".to_owned()))?;
    let (group_id, account_group_bindings) = match &request.account_groups {
        Some(codes) => {
            let groups = resolve_group_codes(&snapshot, codes, subject, &state).await?;
            let default_id = groups[0].id;
            let group_codes = groups
                .iter()
                .map(|group| group.code.clone())
                .collect::<Vec<_>>();
            let binding_policies = resolve_group_routing_policies(
                &group_codes,
                request.group_routing_policies.as_deref(),
            )?;
            let bindings = groups
                .iter()
                .enumerate()
                .map(|(index, group)| {
                    let (routing_strategy, weight) = binding_policies
                        .get(&group.code)
                        .cloned()
                        .unwrap_or_else(|| {
                            (
                                BINDING_STRATEGY_PRICE_FIRST.to_owned(),
                                BINDING_DEFAULT_WEIGHT,
                            )
                        });
                    AccountGroupBindingInput {
                        group_id: group.id,
                        priority: ((index as i32) + 1) * 100,
                        routing_strategy,
                        weight,
                    }
                })
                .collect::<Vec<_>>();
            (Some(default_id), Some(bindings))
        }
        None => match resolve_update_group(&snapshot, &request, subject)? {
            Some(group) => (
                Some(group.id),
                Some(vec![AccountGroupBindingInput {
                    group_id: group.id,
                    priority: 100,
                    routing_strategy: BINDING_STRATEGY_PRICE_FIRST.to_owned(),
                    weight: BINDING_DEFAULT_WEIGHT,
                }]),
            ),
            None => (None, None),
        },
    };
    let requested_modalities = optional_modalities(request.modalities.clone())?;
    let allowed_capabilities = requested_modalities
        .as_ref()
        .map(|modalities| restricted_modalities(modalities));
    let ip_allowlist = optional_ip_allowlist(request.ip_limit.as_deref())?;
    let quota_limit = optional_quota_limit(&request)?;
    let expire_at = optional_expire_at(request.expires.as_deref())?;
    let command = UpdateGatewayApiKeyCommand {
        audit_log_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        tenant_id: subject.tenant_id,
        organization_id: subject.organization_id,
        user_id: subject.user_id,
        operator_id: subject.operator_id(),
        operator_type: SqlScopedSubject::operator_type(),
        api_key_id,
        name: optional_updated_name(request.name.as_deref())?,
        group_id,
        account_group_bindings,
        requested_at: current_timestamp_string(),
        request_id: generate_server_request_id().map_err(app_api_key_request_id_error)?,
        access_policy_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        allowed_capabilities,
        ip_allowlist,
        quota_policy_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        quota_limit,
        expire_at,
        default_for_runtime: request.default_for_runtime,
    };

    let updated = state
        .command_store
        .update_gateway_api_key(command)
        .await
        .map_err(store_error)?
        .ok_or_else(|| AppApiKeyCreateError::BadRequest("api key is not available".to_owned()))?;

    // Per-API-key call-chain policy upsert (key ownership was verified above).
    if let Some(policy) = request.chain {
        validate_chain_policy(&policy).map_err(AppApiKeyCreateError::BadRequest)?;
        if let Some(chain_store) = &state.chain_policy_store {
            chain_store
                .upsert_chain_policy(build_app_chain_policy_command(
                    &state, &subject, api_key_id, policy,
                )?)
                .await
                .map_err(|error| {
                    AppApiKeyCreateError::System(format!(
                        "chain policy could not be saved: {}",
                        error.message
                    ))
                })?;
        }
    }

    let response_snapshot = snapshot.with_updated_api_key(
        merge_updated_api_key_defaults(updated.api_key, existing),
        updated.access_policy,
        updated.quota_policy,
    );
    let used_quotas = state
        .read_store
        .load_api_key_used_quotas(subject.tenant_id, subject.organization_id, subject.user_id)
        .await
        .map_err(system_error)?;
    let used_quotas = used_quota_lookup(used_quotas);
    let item = response_snapshot
        .find_api_key_for_subject(
            api_key_id,
            subject.tenant_id,
            subject.organization_id,
            subject.user_id,
        )
        .map(|api_key| to_item_response(&response_snapshot, api_key, &used_quotas))
        .ok_or_else(|| {
            AppApiKeyCreateError::System("updated api key could not be reloaded".to_owned())
        })?;

    Ok(AppApiKeyUpdateResponse { item })
}

/// Builds the per-API-key chain policy upsert command from the console
/// update request. The key's ownership was verified by the caller.
fn build_app_chain_policy_command(
    state: &AppApiKeyState,
    subject: &SqlScopedSubject,
    api_key_id: i64,
    policy: ChainPolicy,
) -> Result<UpsertChainPolicyCommand, AppApiKeyCreateError> {
    Ok(UpsertChainPolicyCommand {
        subject: AdminChainPolicySubject {
            tenant_id: subject.tenant_id,
            organization_id: subject.organization_id,
            operator_id: subject.operator_id(),
            operator_type: SqlScopedSubject::operator_type(),
        },
        audit_log_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        config_snapshot_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        policy_name: format!("api-key:{api_key_id}"),
        scope_type: ADMIN_CHAIN_POLICY_SCOPE_API_KEY,
        scope_id: api_key_id,
        payload: serde_json::to_value(policy).map_err(|error| {
            AppApiKeyCreateError::System(format!("chain policy could not be serialized: {error}"))
        })?,
        request_id: generate_server_request_id().map_err(app_api_key_request_id_error)?,
        requested_at: current_timestamp_string(),
    })
}

async fn delete_key_inner(
    state: AppApiKeyState,
    subject: SqlScopedSubject,
    _headers: HeaderMap,
    api_key_id: i64,
) -> Result<AppApiKeyDeleteResponse, AppApiKeyCreateError> {
    let api_key_id = positive_api_key_id(api_key_id)?;
    let snapshot = state
        .read_store
        .load_gateway_api_key_management_snapshot()
        .await
        .map_err(system_error)?;
    if snapshot
        .find_api_key_for_subject(
            api_key_id,
            subject.tenant_id,
            subject.organization_id,
            subject.user_id,
        )
        .is_none()
    {
        return Err(AppApiKeyCreateError::BadRequest(
            "api key is not available".to_owned(),
        ));
    }

    let command = DeleteGatewayApiKeyCommand {
        audit_log_uuid: state
            .secret_generator
            .generate_entity_uuid()
            .map_err(system_error)?,
        tenant_id: subject.tenant_id,
        organization_id: subject.organization_id,
        user_id: subject.user_id,
        operator_id: subject.operator_id(),
        operator_type: SqlScopedSubject::operator_type(),
        api_key_id,
        requested_at: current_timestamp_string(),
        request_id: generate_server_request_id().map_err(app_api_key_request_id_error)?,
    };
    let deleted = state
        .command_store
        .delete_gateway_api_key(command)
        .await
        .map_err(store_error)?;
    if !deleted {
        return Err(AppApiKeyCreateError::BadRequest(
            "api key is not available".to_owned(),
        ));
    }

    Ok(AppApiKeyDeleteResponse {
        id: api_key_id.to_string(),
        deleted,
    })
}

fn to_item_response(
    snapshot: &GatewayApiKeyManagementSnapshot,
    api_key: GatewayApiKey,
    used_quotas: &BTreeMap<i64, String>,
) -> AppApiKeyItemResponse {
    to_item_response_with_used_quota(snapshot, api_key, used_quotas, None)
}

fn to_created_item_response(
    snapshot: &GatewayApiKeyManagementSnapshot,
    api_key: GatewayApiKey,
) -> AppApiKeyItemResponse {
    to_item_response_with_used_quota(
        snapshot,
        api_key,
        &BTreeMap::new(),
        Some("0.000000".to_owned()),
    )
}

fn to_item_response_with_used_quota(
    snapshot: &GatewayApiKeyManagementSnapshot,
    api_key: GatewayApiKey,
    used_quotas: &BTreeMap<i64, String>,
    used_quota_override: Option<String>,
) -> AppApiKeyItemResponse {
    let group = snapshot.find_upstream_account_group(api_key.default_account_group_id);
    let access_policy = api_key
        .policy_id
        .and_then(|policy_id| snapshot.find_access_policy(policy_id));
    let quota_policy = api_key
        .quota_policy_id
        .and_then(|policy_id| snapshot.find_quota_policy(policy_id));
    let masked_key = api_key.masked_key();

    AppApiKeyItemResponse {
        id: api_key.id.to_string(),
        name: api_key.display_name(),
        masked_key,
        account_group: group_code(group.as_ref()),
        account_group_name: group_name(group.as_ref()),
        account_groups: account_group_codes(&api_key, snapshot),
        group_bindings: api_key
            .account_group_bindings
            .iter()
            .filter(|binding| binding.binding_role.trim().eq_ignore_ascii_case("route"))
            .map(|binding| AppApiKeyGroupBindingResponse {
                account_group: binding.account_group_code.trim().to_owned(),
                routing_strategy: normalized_binding_strategy(&binding.routing_strategy),
                weight: binding.weight,
                priority: binding.priority,
            })
            .collect(),
        rate: group_rate(group.as_ref()),
        quota: quota_limit(quota_policy.as_ref()),
        used_quota: used_quota_override
            .unwrap_or_else(|| used_quota_for(api_key.id, used_quotas)),
        modalities: modalities(access_policy.as_ref()),
        ip_limit: ip_limit(access_policy.as_ref()),
        created: api_key.created_at.clone(),
        expires: api_key
            .expire_at
            .clone()
            .unwrap_or_else(|| "never".to_owned()),
        status: api_key.status_label(),
        default_for_runtime: api_key.default_for_runtime,
    }
}

fn group_code(group: Option<&UpstreamAccountGroup>) -> String {
    group
        .map(|group| group.code.clone())
        .unwrap_or_else(|| "unassigned".to_owned())
}

fn group_name(group: Option<&UpstreamAccountGroup>) -> String {
    group
        .map(UpstreamAccountGroup::display_name)
        .unwrap_or_else(|| "Unassigned".to_owned())
}

fn group_rate(group: Option<&UpstreamAccountGroup>) -> Option<String> {
    group.map(|group| format!("{}x", group.sale_multiplier.to_fixed_string(2)))
}

/// Route binding group codes (priority order) with the default group appended
/// when it is not part of the bindings.
fn account_group_codes(
    api_key: &GatewayApiKey,
    snapshot: &GatewayApiKeyManagementSnapshot,
) -> Vec<String> {
    let mut codes: Vec<String> = api_key
        .account_group_bindings
        .iter()
        .filter(|binding| binding.binding_role.trim().eq_ignore_ascii_case("route"))
        .map(|binding| binding.account_group_code.trim().to_owned())
        .filter(|code| !code.is_empty())
        .collect::<Vec<_>>();
    let default_code = group_code(
        snapshot
            .find_upstream_account_group(api_key.default_account_group_id)
            .as_ref(),
    );
    if default_code != "unassigned" && !codes.iter().any(|code| code == &default_code) {
        codes.push(default_code);
    }
    codes
}

/// Per-key group binding routing policies keyed by group code (strategy, weight).
/// Every bound group is present; entries missing from the request default to
/// `price_first`/weight 100. Unknown strategies are rejected; the legacy
/// `auto` value is treated as `price_first` for backward compatibility.
fn resolve_group_routing_policies(
    group_codes: &[String],
    policies: Option<&[GroupRoutingPolicy]>,
) -> Result<BTreeMap<String, (String, i32)>, AppApiKeyCreateError> {
    let mut resolved = group_codes
        .iter()
        .map(|code| {
            (
                code.clone(),
                (
                    BINDING_STRATEGY_PRICE_FIRST.to_owned(),
                    BINDING_DEFAULT_WEIGHT,
                ),
            )
        })
        .collect::<BTreeMap<_, _>>();
    if let Some(policies) = policies {
        for policy in policies {
            let Some(code) = policy
                .account_group
                .as_deref()
                .map(str::trim)
                .filter(|code| !code.is_empty())
            else {
                return Err(AppApiKeyCreateError::BadRequest(
                    "groupRoutingPolicies[].accountGroup is required".to_owned(),
                ));
            };
            if !resolved.contains_key(code) {
                return Err(AppApiKeyCreateError::BadRequest(format!(
                    "groupRoutingPolicies references a group that is not bound to this API key: {code}"
                )));
            }
            let strategy = match policy.routing_strategy.as_deref() {
                None | Some("auto") => BINDING_STRATEGY_PRICE_FIRST,
                Some(
                    value @ (BINDING_STRATEGY_WEIGHTED
                    | BINDING_STRATEGY_PRICE_FIRST
                    | BINDING_STRATEGY_QUALITY_FIRST),
                ) => value,
                Some(value) => {
                    return Err(AppApiKeyCreateError::BadRequest(format!(
                        "unsupported groupRoutingPolicies routingStrategy: {value}"
                    )));
                }
            };
            let weight = policy.weight.unwrap_or(BINDING_DEFAULT_WEIGHT);
            if !(0..=BINDING_MAX_WEIGHT).contains(&weight) {
                return Err(AppApiKeyCreateError::BadRequest(format!(
                    "groupRoutingPolicies weight must be in 0..={BINDING_MAX_WEIGHT}: {weight}"
                )));
            }
            resolved.insert(code.to_owned(), (strategy.to_owned(), weight));
        }
    }
    Ok(resolved)
}

/// Normalizes a persisted binding strategy for response payloads; legacy
/// `auto` and unknown values fall back to the default `price_first`.
fn normalized_binding_strategy(value: &str) -> String {
    match value.trim() {
        BINDING_STRATEGY_WEIGHTED
        | BINDING_STRATEGY_PRICE_FIRST
        | BINDING_STRATEGY_QUALITY_FIRST => value.trim().to_owned(),
        _ => BINDING_STRATEGY_PRICE_FIRST.to_owned(),
    }
}

fn quota_limit(quota_policy: Option<&QuotaPolicy>) -> String {
    quota_policy
        .and_then(|policy| policy.quota_limit)
        .map(|quota| quota.to_fixed_string(6))
        .unwrap_or_else(|| "unlimited".to_owned())
}

fn used_quota_lookup(rows: Vec<(i64, String)>) -> BTreeMap<i64, String> {
    rows.into_iter().collect()
}

fn used_quota_for(api_key_id: i64, used_quotas: &BTreeMap<i64, String>) -> String {
    used_quotas
        .get(&api_key_id)
        .cloned()
        .unwrap_or_else(|| "0.000000".to_owned())
}

fn modalities(policy: Option<&GatewayAccessPolicy>) -> Vec<String> {
    let Some(policy) = policy else {
        return unrestricted_modalities();
    };
    if policy.allowed_capabilities.is_empty() {
        return unrestricted_modalities();
    }
    policy.allowed_capabilities.clone()
}

fn ip_limit(policy: Option<&GatewayAccessPolicy>) -> String {
    let Some(policy) = policy else {
        return "unrestricted".to_owned();
    };
    if policy.ip_allowlist.is_empty() {
        "unrestricted".to_owned()
    } else {
        policy.ip_allowlist.join(", ")
    }
}

fn unrestricted_modalities() -> Vec<String> {
    UNRESTRICTED_MODALITIES
        .iter()
        .map(|modality| (*modality).to_owned())
        .collect()
}

async fn resolve_groups(
    snapshot: &GatewayApiKeyManagementSnapshot,
    request: &AppApiKeyCreateRequest,
    subject: SqlScopedSubject,
    state: &AppApiKeyState,
) -> Result<Vec<UpstreamAccountGroup>, AppApiKeyCreateError> {
    if let Some(codes) = &request.account_groups {
        return resolve_group_codes(snapshot, codes, subject, state).await;
    }
    Ok(vec![
        resolve_group(snapshot, request, subject, state).await?,
    ])
}

async fn resolve_group_codes(
    snapshot: &GatewayApiKeyManagementSnapshot,
    codes: &[String],
    subject: SqlScopedSubject,
    state: &AppApiKeyState,
) -> Result<Vec<UpstreamAccountGroup>, AppApiKeyCreateError> {
    let mut groups: Vec<UpstreamAccountGroup> = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for code in codes {
        let normalized = code.trim();
        if normalized.is_empty() {
            continue;
        }
        if !seen.insert(normalized.to_owned()) {
            continue;
        }
        if let Some(group) = snapshot.find_upstream_account_group_by_code_for_subject(
            normalized,
            subject.tenant_id,
            subject.organization_id,
        ) {
            groups.push(group);
            continue;
        }
        if normalized == DEFAULT_ACCOUNT_GROUP {
            groups.push(ensure_default_group(snapshot, subject, state).await?);
            continue;
        }
        return Err(AppApiKeyCreateError::BadRequest(format!(
            "account group {normalized} is not available"
        )));
    }
    if groups.is_empty() {
        return Err(AppApiKeyCreateError::BadRequest(
            "accountGroups must not be empty".to_owned(),
        ));
    }
    Ok(groups)
}

async fn resolve_group(
    snapshot: &GatewayApiKeyManagementSnapshot,
    request: &AppApiKeyCreateRequest,
    subject: SqlScopedSubject,
    state: &AppApiKeyState,
) -> Result<UpstreamAccountGroup, AppApiKeyCreateError> {
    if let Some(group_id) = request.account_group_id {
        return snapshot
            .find_upstream_account_group_for_subject(
                group_id,
                subject.tenant_id,
                subject.organization_id,
            )
            .ok_or_else(|| {
                AppApiKeyCreateError::BadRequest("account group is not available".to_owned())
            });
    }

    if let Some(group_code) = request
        .account_group
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        if let Some(group) = snapshot.find_upstream_account_group_by_code_for_subject(
            group_code,
            subject.tenant_id,
            subject.organization_id,
        ) {
            return Ok(group);
        }
        if group_code == DEFAULT_ACCOUNT_GROUP {
            return ensure_default_group(snapshot, subject, state).await;
        }
        return Err(AppApiKeyCreateError::BadRequest(
            "account group is not available".to_owned(),
        ));
    }

    // No explicit group was requested: apply the same semantic rule the
    // auth-token channel applies — the group the subject marked `is_default`
    // first, the seeded `default-group` code convention second, "the only group
    // in scope" third. A key created without a group must therefore land on the
    // same account pool a signed-in session of the same subject routes to;
    // two different rules would make the same tenant behave differently
    // depending on which credential shape the client used. Only a subject that
    // owns no group at all gets one created.
    if let Some(selection) = select_default_account_group_for_subject(
        &snapshot.upstream_account_groups,
        subject.tenant_id,
        subject.organization_id,
    ) {
        return Ok(selection.group);
    }
    ensure_default_group(snapshot, subject, state).await
}

fn resolve_update_group(
    snapshot: &GatewayApiKeyManagementSnapshot,
    request: &AppApiKeyUpdateRequest,
    subject: SqlScopedSubject,
) -> Result<Option<UpstreamAccountGroup>, AppApiKeyCreateError> {
    if let Some(group_id) = request.account_group_id {
        return snapshot
            .find_upstream_account_group_for_subject(
                group_id,
                subject.tenant_id,
                subject.organization_id,
            )
            .map(Some)
            .ok_or_else(|| {
                AppApiKeyCreateError::BadRequest("account group is not available".to_owned())
            });
    }

    let Some(group_code) = request
        .account_group
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    else {
        return Ok(None);
    };

    snapshot
        .find_upstream_account_group_by_code_for_subject(
            group_code,
            subject.tenant_id,
            subject.organization_id,
        )
        .map(Some)
        .ok_or_else(|| {
            AppApiKeyCreateError::BadRequest("account group is not available".to_owned())
        })
}

async fn ensure_default_group(
    snapshot: &GatewayApiKeyManagementSnapshot,
    subject: SqlScopedSubject,
    state: &AppApiKeyState,
) -> Result<UpstreamAccountGroup, AppApiKeyCreateError> {
    let pricing_plan_code =
        default_pricing_plan_code(snapshot, subject.tenant_id, subject.organization_id);
    let group = state
        .command_store
        .ensure_default_upstream_account_group(EnsureDefaultUpstreamAccountGroupCommand {
            group_uuid: state
                .secret_generator
                .generate_entity_uuid()
                .map_err(system_error)?,
            tenant_id: subject.tenant_id,
            organization_id: subject.organization_id,
            code: DEFAULT_ACCOUNT_GROUP.to_owned(),
            name: DEFAULT_ACCOUNT_GROUP_NAME.to_owned(),
            pricing_plan_code,
            cost_multiplier: DecimalValue::ONE,
            sale_multiplier: DecimalValue::ONE,
            requested_at: current_timestamp_string(),
        })
        .await
        .map_err(store_error)?;
    if !group.code.eq(DEFAULT_ACCOUNT_GROUP) {
        return Err(AppApiKeyCreateError::System(
            "default account group command returned unexpected group".to_owned(),
        ));
    }
    Ok(group)
}

fn default_pricing_plan_code(
    snapshot: &GatewayApiKeyManagementSnapshot,
    tenant_id: i64,
    organization_id: i64,
) -> String {
    snapshot
        .upstream_account_groups
        .iter()
        .filter(|group| {
            crate::domain::upstream_account_group_in_subject_scope(
                group,
                tenant_id,
                organization_id,
            )
        })
        .map(|group| group.pricing_plan_code.trim())
        .find(|value| !value.is_empty())
        .unwrap_or(DEFAULT_PRICING_PLAN_CODE)
        .to_owned()
}

fn normalize_name(value: Option<&str>) -> Result<String, AppApiKeyCreateError> {
    let name = value.unwrap_or("").trim();
    if name.is_empty() {
        return Err(AppApiKeyCreateError::BadRequest(
            "api key name is required".to_owned(),
        ));
    }
    if name.chars().count() > 128 {
        return Err(AppApiKeyCreateError::BadRequest(
            "api key name must be at most 128 characters".to_owned(),
        ));
    }
    Ok(name.to_owned())
}

fn optional_updated_name(value: Option<&str>) -> Result<Option<String>, AppApiKeyCreateError> {
    match value {
        Some(value) => normalize_name(Some(value)).map(Some),
        None => Ok(None),
    }
}

fn normalize_idempotency_key(headers: &HeaderMap) -> Result<String, AppApiKeyCreateError> {
    let value = header_value(headers, IDEMPOTENCY_KEY_HEADER).ok_or_else(|| {
        AppApiKeyCreateError::BadRequest("Idempotency-Key header is required".to_owned())
    })?;
    validate_request_token(value, "Idempotency-Key")
}

fn header_value<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    headers
        .get(name)
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .filter(|value| !value.is_empty())
}

fn validate_request_token(value: &str, field: &str) -> Result<String, AppApiKeyCreateError> {
    if value.chars().count() > 128 {
        return Err(AppApiKeyCreateError::BadRequest(format!(
            "{field} must be at most 128 characters"
        )));
    }
    if !value.bytes().all(|byte| (0x21..=0x7e).contains(&byte)) {
        return Err(AppApiKeyCreateError::BadRequest(format!(
            "{field} must contain only visible ASCII characters"
        )));
    }
    Ok(value.to_owned())
}

fn app_api_key_request_id_error(error: RequestIdError) -> AppApiKeyCreateError {
    match error {
        RequestIdError::Invalid(message) => AppApiKeyCreateError::BadRequest(message),
        RequestIdError::System(message) => AppApiKeyCreateError::System(message),
    }
}

fn normalize_modalities(value: Option<Vec<String>>) -> Result<Vec<String>, AppApiKeyCreateError> {
    let requested = value.unwrap_or_else(unrestricted_modalities);
    let mut modalities = Vec::new();
    for item in requested {
        let item = item.trim().to_ascii_lowercase();
        if item.is_empty() {
            continue;
        }
        if !UNRESTRICTED_MODALITIES.contains(&item.as_str()) {
            return Err(AppApiKeyCreateError::BadRequest(format!(
                "unsupported api key modality: {item}"
            )));
        }
        if !modalities.contains(&item) {
            modalities.push(item);
        }
    }
    if modalities.is_empty() {
        return Err(AppApiKeyCreateError::BadRequest(
            "at least one api key modality is required".to_owned(),
        ));
    }
    Ok(modalities)
}

fn optional_modalities(
    value: Option<Vec<String>>,
) -> Result<Option<Vec<String>>, AppApiKeyCreateError> {
    match value {
        Some(value) => normalize_modalities(Some(value)).map(Some),
        None => Ok(None),
    }
}

fn restricted_modalities(modalities: &[String]) -> Vec<String> {
    let unrestricted = unrestricted_modalities();
    if modalities == unrestricted.as_slice() {
        Vec::new()
    } else {
        modalities.to_vec()
    }
}

fn normalize_ip_allowlist(value: Option<&str>) -> Result<Vec<String>, AppApiKeyCreateError> {
    let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(Vec::new());
    };
    if value.eq_ignore_ascii_case("unrestricted") {
        return Ok(Vec::new());
    }

    let mut items = Vec::new();
    for item in value.split(',') {
        let item = item.trim();
        if item.is_empty() {
            continue;
        }
        if item.chars().count() > 64 {
            return Err(AppApiKeyCreateError::BadRequest(
                "ip allowlist entry must be at most 64 characters".to_owned(),
            ));
        }
        let normalized = normalize_ip_allowlist_entry(item)?;
        if !items.contains(&normalized) {
            items.push(normalized);
        }
    }
    Ok(items)
}

fn optional_ip_allowlist(value: Option<&str>) -> Result<Option<Vec<String>>, AppApiKeyCreateError> {
    match value {
        Some(value) => normalize_ip_allowlist(Some(value)).map(Some),
        None => Ok(None),
    }
}

fn normalize_ip_allowlist_entry(value: &str) -> Result<String, AppApiKeyCreateError> {
    if value.matches('/').count() > 1 {
        return Err(AppApiKeyCreateError::BadRequest(format!(
            "invalid ip allowlist entry: {value}"
        )));
    }

    if let Some((address, prefix)) = value.split_once('/') {
        let address = parse_ip_address(address, value)?;
        let prefix = parse_cidr_prefix(prefix, address, value)?;
        return Ok(format!("{address}/{prefix}"));
    }

    parse_ip_address(value, value).map(|address| address.to_string())
}

fn parse_ip_address(value: &str, original: &str) -> Result<IpAddr, AppApiKeyCreateError> {
    value.parse::<IpAddr>().map_err(|_| {
        AppApiKeyCreateError::BadRequest(format!("invalid ip allowlist entry: {original}"))
    })
}

fn parse_cidr_prefix(
    value: &str,
    address: IpAddr,
    original: &str,
) -> Result<u8, AppApiKeyCreateError> {
    if value.is_empty() || !value.chars().all(|ch| ch.is_ascii_digit()) {
        return Err(AppApiKeyCreateError::BadRequest(format!(
            "invalid ip allowlist entry: {original}"
        )));
    }
    let prefix = value.parse::<u8>().map_err(|_| {
        AppApiKeyCreateError::BadRequest(format!("invalid ip allowlist entry: {original}"))
    })?;
    let max_prefix = match address {
        IpAddr::V4(_) => 32,
        IpAddr::V6(_) => 128,
    };
    if prefix > max_prefix {
        return Err(AppApiKeyCreateError::BadRequest(format!(
            "invalid ip allowlist entry: {original}"
        )));
    }
    Ok(prefix)
}

fn normalize_quota_limit(
    request: &AppApiKeyCreateRequest,
) -> Result<Option<DecimalValue>, AppApiKeyCreateError> {
    if request.is_unlimited_quota.unwrap_or(false) {
        return Ok(None);
    }
    let Some(quota) = request
        .quota
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    else {
        return Ok(None);
    };
    let quota = DecimalValue::parse(quota)
        .map_err(|error| AppApiKeyCreateError::BadRequest(error.to_string()))?;
    if quota <= DecimalValue::ZERO {
        return Err(AppApiKeyCreateError::BadRequest(
            "api key quota must be greater than zero".to_owned(),
        ));
    }
    Ok(Some(quota))
}

fn optional_quota_limit(
    request: &AppApiKeyUpdateRequest,
) -> Result<Option<Option<DecimalValue>>, AppApiKeyCreateError> {
    if request.is_unlimited_quota.unwrap_or(false) {
        return Ok(Some(None));
    }
    if request.quota.is_none() {
        return Ok(None);
    }
    let Some(quota) = request
        .quota
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    else {
        return Ok(Some(None));
    };
    let quota = DecimalValue::parse(quota)
        .map_err(|error| AppApiKeyCreateError::BadRequest(error.to_string()))?;
    if quota <= DecimalValue::ZERO {
        return Err(AppApiKeyCreateError::BadRequest(
            "api key quota must be greater than zero".to_owned(),
        ));
    }
    Ok(Some(Some(quota)))
}

fn normalize_expire_at(value: Option<&str>) -> Result<Option<String>, AppApiKeyCreateError> {
    let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(None);
    };
    if value.eq_ignore_ascii_case("never") {
        return Ok(None);
    }
    let normalized = value.replace('T', " ");
    let normalized = match normalized.len() {
        16 => format!("{normalized}:00"),
        19 => normalized,
        _ => {
            return Err(AppApiKeyCreateError::BadRequest(
                "api key expiration must use YYYY-MM-DDTHH:mm format".to_owned(),
            ));
        }
    };
    validate_timestamp(&normalized)?;
    Ok(Some(normalized))
}

fn optional_expire_at(value: Option<&str>) -> Result<Option<Option<String>>, AppApiKeyCreateError> {
    match value {
        Some(value) => normalize_expire_at(Some(value)).map(Some),
        None => Ok(None),
    }
}

fn validate_timestamp(value: &str) -> Result<(), AppApiKeyCreateError> {
    if value.len() != 19 {
        return invalid_timestamp();
    }
    let bytes = value.as_bytes();
    if bytes[4] != b'-'
        || bytes[7] != b'-'
        || bytes[10] != b' '
        || bytes[13] != b':'
        || bytes[16] != b':'
    {
        return invalid_timestamp();
    }
    let year = parse_timestamp_number(&value[0..4])?;
    let month = parse_timestamp_number(&value[5..7])?;
    let day = parse_timestamp_number(&value[8..10])?;
    let hour = parse_timestamp_number(&value[11..13])?;
    let minute = parse_timestamp_number(&value[14..16])?;
    let second = parse_timestamp_number(&value[17..19])?;

    if year < 1970
        || !(1..=12).contains(&month)
        || day < 1
        || day > days_in_month(year, month)
        || hour > 23
        || minute > 59
        || second > 59
    {
        return invalid_timestamp();
    }

    Ok(())
}

fn parse_timestamp_number(value: &str) -> Result<i64, AppApiKeyCreateError> {
    if !value.chars().all(|ch| ch.is_ascii_digit()) {
        return invalid_timestamp();
    }
    value.parse::<i64>().map_err(|_| {
        AppApiKeyCreateError::BadRequest("api key expiration must be a valid timestamp".to_owned())
    })
}

fn invalid_timestamp<T>() -> Result<T, AppApiKeyCreateError> {
    Err(AppApiKeyCreateError::BadRequest(
        "api key expiration must be a valid timestamp".to_owned(),
    ))
}

fn days_in_month(year: i64, month: i64) -> i64 {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if is_leap_year(year) => 29,
        2 => 28,
        _ => 0,
    }
}

fn is_leap_year(year: i64) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

fn key_prefix(raw_key: &str) -> String {
    raw_key.chars().take(16).collect()
}

fn positive_api_key_id(value: i64) -> Result<i64, AppApiKeyCreateError> {
    if value > 0 {
        Ok(value)
    } else {
        Err(AppApiKeyCreateError::BadRequest(
            "api key id must be a positive integer".to_owned(),
        ))
    }
}

fn merge_updated_api_key_defaults(
    mut updated: GatewayApiKey,
    existing: GatewayApiKey,
) -> GatewayApiKey {
    if updated.key_prefix.is_empty() {
        updated.key_prefix = existing.key_prefix;
    }
    if updated.key_display_masked.is_empty() {
        updated.key_display_masked = existing.key_display_masked;
    }
    if updated.key_hash.is_empty() {
        updated.key_hash = existing.key_hash;
    }
    if updated.created_at.is_empty() {
        updated.created_at = existing.created_at;
    }
    updated
}

fn mask_created_key(raw_key: &str) -> String {
    let prefix: String = raw_key.chars().take(16).collect();
    let mut suffix_chars: Vec<char> = raw_key.chars().rev().take(4).collect();
    suffix_chars.reverse();
    let suffix: String = suffix_chars.into_iter().collect();
    format!("{prefix}********{suffix}")
}

fn system_error(error: DomainError) -> AppApiKeyCreateError {
    AppApiKeyCreateError::System(error.to_string())
}

fn store_error(error: DomainError) -> AppApiKeyCreateError {
    if error.is_conflict() {
        AppApiKeyCreateError::Conflict(error.to_string())
    } else {
        AppApiKeyCreateError::System(error.to_string())
    }
}

#[derive(Debug)]
enum AppApiKeyCreateError {
    BadRequest(String),
    Conflict(String),
    NotFound(String),
    RateLimited(String),
    System(String),
}

#[cfg(test)]
mod tests {
    use super::*;

    fn codes(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| (*value).to_owned()).collect()
    }

    fn policy(
        account_group: &str,
        strategy: Option<&str>,
        weight: Option<i32>,
    ) -> GroupRoutingPolicy {
        GroupRoutingPolicy {
            account_group: Some(account_group.to_owned()),
            routing_strategy: strategy.map(str::to_owned),
            weight,
        }
    }

    #[test]
    fn missing_policies_default_to_price_first_weight_100() {
        let resolved = resolve_group_routing_policies(&codes(&["g1", "g2"]), None).unwrap();
        assert_eq!(
            resolved.get("g1"),
            Some(&(BINDING_STRATEGY_PRICE_FIRST.to_owned(), 100))
        );
        assert_eq!(
            resolved.get("g2"),
            Some(&(BINDING_STRATEGY_PRICE_FIRST.to_owned(), 100))
        );
    }

    #[test]
    fn explicit_policies_override_defaults() {
        let policies = vec![
            policy("g1", Some("weighted"), Some(200)),
            policy("g2", Some("quality_first"), None),
        ];
        let resolved =
            resolve_group_routing_policies(&codes(&["g1", "g2"]), Some(&policies)).unwrap();
        assert_eq!(
            resolved.get("g1"),
            Some(&(BINDING_STRATEGY_WEIGHTED.to_owned(), 200))
        );
        assert_eq!(
            resolved.get("g2"),
            Some(&(BINDING_STRATEGY_QUALITY_FIRST.to_owned(), 100))
        );
    }

    #[test]
    fn legacy_auto_strategy_is_treated_as_price_first() {
        let policies = vec![policy("g1", Some("auto"), None)];
        let resolved = resolve_group_routing_policies(&codes(&["g1"]), Some(&policies)).unwrap();
        assert_eq!(
            resolved.get("g1"),
            Some(&(BINDING_STRATEGY_PRICE_FIRST.to_owned(), 100))
        );
    }

    #[test]
    fn unknown_group_is_rejected() {
        let policies = vec![policy("missing", Some("weighted"), None)];
        let error = resolve_group_routing_policies(&codes(&["g1"]), Some(&policies)).unwrap_err();
        assert!(matches!(error, AppApiKeyCreateError::BadRequest(_)));
    }

    #[test]
    fn unknown_strategy_is_rejected() {
        let policies = vec![policy("g1", Some("round_robin"), None)];
        let error = resolve_group_routing_policies(&codes(&["g1"]), Some(&policies)).unwrap_err();
        assert!(matches!(error, AppApiKeyCreateError::BadRequest(_)));
    }

    #[test]
    fn weight_out_of_range_is_rejected() {
        let policies = vec![policy("g1", None, Some(10001))];
        let error = resolve_group_routing_policies(&codes(&["g1"]), Some(&policies)).unwrap_err();
        assert!(matches!(error, AppApiKeyCreateError::BadRequest(_)));
    }

    #[test]
    fn normalized_strategy_maps_legacy_values_to_price_first() {
        assert_eq!(
            normalized_binding_strategy("auto"),
            BINDING_STRATEGY_PRICE_FIRST
        );
        assert_eq!(
            normalized_binding_strategy(""),
            BINDING_STRATEGY_PRICE_FIRST
        );
        assert_eq!(
            normalized_binding_strategy("least_cost"),
            BINDING_STRATEGY_PRICE_FIRST
        );
        assert_eq!(
            normalized_binding_strategy("weighted"),
            BINDING_STRATEGY_WEIGHTED
        );
        assert_eq!(
            normalized_binding_strategy("quality_first"),
            BINDING_STRATEGY_QUALITY_FIRST
        );
    }
}
