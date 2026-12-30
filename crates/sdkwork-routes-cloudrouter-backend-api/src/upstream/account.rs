use axum::extract::rejection::{JsonRejection, QueryRejection};
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use sdkwork_cloudrouter_router_service::api::admin_sql_subject::RequiredAdminSqlScopedSubject;
use sdkwork_cloudrouter_router_service::ports::{
    AdminLlmProtocolConfig, AdminUpstreamAccountCredentialItem,
    AdminUpstreamAccountCredentialSecretItem, AdminUpstreamAccountItem,
    AdminUpstreamAccountMembershipInput, AdminUpstreamAccountVerificationItem,
    AdminUpstreamModelDiscoveryItem, AdminUpstreamResourceInput,
    CreateAdminUpstreamAccountCredentialCommand, DiscoverAdminUpstreamModelsCommand,
    SaveAdminUpstreamAccountCommand, VerifyAdminUpstreamAccountCommand,
};
use sdkwork_utils_rust::{parse_datetime, SdkWorkResultCode};
use serde::{Deserialize, Serialize};

use super::shared::{
    bounded_list_response, collection_item_response, decode_json, decode_query, domain_error,
    idempotency_uuid, item_response, list_query, list_response, model_discovery_error,
    no_content_response, not_found, optional_https_base_url, optional_text, parse_id,
    parse_if_match, parse_protocol_config, positive_decimal, problem, problem_keyed, requested_at,
    required_text, subject, success_response, verification_error, ListQuery, ProtocolConfigInput,
    RequestResult, UpstreamState, MAX_CODE_LENGTH, MAX_PROTOCOLS,
};
use super::supplier::ResourceResponse;
use super::{model_list, ModelListEntryInput, ModelListEntryResponse};

const MAX_NAME_LENGTH: usize = 200;
const MAX_SECRET_LENGTH: usize = 65_536;
const ACCOUNT_CREATE_IDEMPOTENCY_SCOPE: i64 = 1_000_002;

/// 归一化计费模式；空值/未知回退默认 prepay（预扣）。
fn normalize_billing_mode(value: Option<&str>) -> String {
    match value
        .map(str::trim)
        .unwrap_or_default()
        .to_ascii_lowercase()
        .as_str()
    {
        "postpay" | "postpaid" => "postpay".to_owned(),
        _ => "prepay".to_owned(),
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountCreateRequest {
    supplier_id: String,
    /// Optional target organization id; when present it must equal the
    /// authenticated admin organization and the account is always persisted
    /// with that verified organization scope.
    organization_id: Option<String>,
    preferred_endpoint_id: Option<String>,
    /// 账号级默认 Base URL；空/缺省 = 未配置（继承供应商默认）。
    default_base_url: Option<String>,
    /// 账号级各 LLM 协议独立 Base URL 覆盖；空/缺省 = 继承供应商配置。
    protocols: Option<Vec<ProtocolConfigInput>>,
    account_code: Option<String>,
    account_name: String,
    account_type: Option<String>,
    auth_method_code: String,
    external_account_id: Option<String>,
    environment: Option<i32>,
    region_code: Option<String>,
    quota_limit: Option<String>,
    upstream_balance_currency: Option<String>,
    contract_cost_multiplier: Option<String>,
    #[serde(default, with = "sdkwork_utils_rust::serde_int64::option")]
    rpm_limit: Option<i64>,
    timeout_ms: Option<i32>,
    status: Option<i32>,
    billing_mode: Option<String>,
    /// Whether invocations routed to this account participate in billing and
    /// deduct Token Bank balance. Only the tenant-global `organization_id = 0`
    /// pool can bill; organization-scoped admin accounts are forced to `false`
    /// and reject an explicit `true`.
    billing_enabled: Option<bool>,
    mock_enabled: Option<bool>,
    /// 账号级模型黑白名单（scope_type='account'；deny 行 → 黑名单，allow 行 → 白名单）。
    model_blacklist: Option<Vec<ModelListEntryInput>>,
    model_whitelist: Option<Vec<ModelListEntryInput>>,
    api_key: Option<String>,
    /// 创建时在同一事务内加入的账号分组隶属关系；缺省/空 = 不加入任何分组。
    memberships: Option<Vec<AccountMembershipInput>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountMembershipInput {
    group_id: String,
    enabled: Option<bool>,
    priority: Option<i32>,
    routing_weight: Option<i32>,
    supported_models: Option<Vec<ModelListEntryInput>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountUpdateRequest {
    supplier_id: Option<String>,
    /// Organization scope precheck; when present it must equal the account's
    /// existing verified organization scope (the scope is immutable).
    organization_id: Option<String>,
    /// 更新语义：字段缺省 = 保持当前值；显式 null = 清除（恢复自动选择）；字符串 = 设置为该端点。
    /// 外层 Option 区分「字段是否提交」（缺省经 #[serde(default)] 为 None），
    /// 内层 Option 区分「显式 null」与「具体端点 id」（见 deserialize_preferred_endpoint）。
    #[serde(default, deserialize_with = "deserialize_preferred_endpoint")]
    preferred_endpoint_id: Option<Option<String>>,
    /// 更新语义：缺省 = 保持；空串 = 清除（继承供应商默认）。
    default_base_url: Option<String>,
    /// 更新语义：缺省 = 保持；空数组 = 清除全部协议覆盖（继承供应商配置）。
    protocols: Option<Vec<ProtocolConfigInput>>,
    account_name: Option<String>,
    account_type: Option<String>,
    auth_method_code: Option<String>,
    external_account_id: Option<String>,
    environment: Option<i32>,
    region_code: Option<String>,
    quota_limit: Option<String>,
    upstream_balance_currency: Option<String>,
    contract_cost_multiplier: Option<String>,
    #[serde(default, with = "sdkwork_utils_rust::serde_int64::option")]
    rpm_limit: Option<i64>,
    timeout_ms: Option<i32>,
    status: Option<i32>,
    billing_mode: Option<String>,
    /// Whether the account participates in billing / Token Bank deductions.
    /// Organization-scoped accounts are always non-billing and reject an
    /// explicit `true`; tenant-global accounts may toggle the flag.
    billing_enabled: Option<bool>,
    mock_enabled: Option<bool>,
    /// 账号级模型黑白名单；缺省 = 保持当前；空数组 = 清除全部规则。
    model_blacklist: Option<Vec<ModelListEntryInput>>,
    model_whitelist: Option<Vec<ModelListEntryInput>>,
    /// 分组隶属关系；缺省 = 保持当前，数组 = 在同一事务内全量替换，
    /// 空数组表示移出全部分组。每项保留自己的成员级配置。
    memberships: Option<Vec<AccountMembershipInput>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct CredentialCreateRequest {
    credential_name: String,
    secret: String,
    priority: Option<i32>,
    expires_at: Option<String>,
}

/// Server-side reactivation of a deactivated credential: the new row is
/// cloned from the source credential inside the store, so no secret material
/// crosses this API in either direction.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct CredentialReactivateRequest {
    credential_name: String,
    priority: Option<i32>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountVerifyRequest {
    endpoint_id: Option<String>,
    credential_id: Option<String>,
    timeout_ms: Option<u64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountModelsDiscoverRequest {
    supplier_id: String,
    account_id: Option<String>,
    auth_method_code: String,
    base_url: String,
    api_key: Option<String>,
    timeout_ms: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AccountModelsDiscoverResponse {
    supplier_id: String,
    supplier_code: String,
    account_id: Option<String>,
    auth_method_code: String,
    base_url: String,
    models: Vec<String>,
    status_code: u16,
    latency_ms: String,
    discovered_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountResourceReplaceRequest {
    items: Vec<AccountResourceRequestItem>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountResourceRequestItem {
    resource_code: Option<String>,
    resource_group_code: Option<String>,
    grant_type: Option<String>,
    priority: Option<i32>,
    status: Option<i32>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AccountResponse {
    id: String,
    uuid: String,
    organization_id: String,
    supplier_id: String,
    supplier_code: String,
    preferred_endpoint_id: Option<String>,
    default_base_url: Option<String>,
    protocols: Vec<AdminLlmProtocolConfig>,
    account_code: String,
    account_name: String,
    account_type: String,
    auth_method_code: String,
    external_account_id: Option<String>,
    environment: Option<i32>,
    region_code: Option<String>,
    quota_limit: Option<String>,
    quota_used: Option<String>,
    upstream_balance_amount: Option<String>,
    upstream_balance_currency: Option<String>,
    contract_cost_multiplier: String,
    rpm_limit: Option<String>,
    timeout_ms: Option<i32>,
    billing_mode: String,
    billing_enabled: bool,
    mock_enabled: bool,
    has_active_credential: bool,
    test_passed: bool,
    last_tested_at: Option<String>,
    model_blacklist: Vec<ModelListEntryResponse>,
    model_whitelist: Vec<ModelListEntryResponse>,
    group_ids: Vec<String>,
    memberships: Vec<AccountMembershipResponse>,
    health_status: i32,
    status: i32,
    version: String,
    updated_at: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AccountMembershipResponse {
    id: String,
    account_group_id: String,
    priority: i32,
    routing_weight: i32,
    enabled: bool,
    status: i32,
    supported_models: Vec<ModelListEntryResponse>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CredentialResponse {
    id: String,
    auth_method_code: String,
    credential_name: String,
    masked_label: Option<String>,
    credential_version: String,
    priority: i32,
    is_active: bool,
    expires_at: Option<String>,
    last_rotated_at: Option<String>,
    last_verified_at: Option<String>,
    last_used_at: Option<String>,
    status: i32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CredentialSecretResponse {
    id: String,
    account_id: String,
    credential_name: String,
    auth_method_code: String,
    masked_label: Option<String>,
    credential_version: String,
    is_active: bool,
    status: i32,
    /// 解密后的明文密钥。仅此端点下发；列表端点恒不含该字段。
    secret: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AccountVerificationResponse {
    id: String,
    account_id: String,
    supplier_code: String,
    endpoint_id: String,
    credential_id: String,
    success: bool,
    status_code: Option<u16>,
    latency_ms: String,
    verified_at: String,
    message: String,
}

pub(super) fn routes() -> Router<UpstreamState> {
    Router::new()
        .route(
            "/backend/v3/api/ai/upstream_accounts",
            get(list_accounts).post(create_account),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/{accountId}",
            get(get_account)
                .patch(update_account)
                .delete(delete_account),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/{accountId}/credentials",
            get(list_credentials).post(create_credential),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}",
            axum::routing::delete(deactivate_credential),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}/secret",
            get(reveal_credential_secret),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}/reactivate",
            axum::routing::post(reactivate_credential),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/{accountId}/resources",
            get(list_resources).put(replace_resources),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/discover_models",
            axum::routing::post(discover_account_models),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/initialize_defaults",
            axum::routing::post(super::default_account_initialization::initialize_default_accounts),
        )
        .route(
            "/backend/v3/api/ai/upstream_accounts/{accountId}/verify",
            axum::routing::post(verify_account),
        )
}

async fn list_accounts(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    query: Result<Query<ListQuery>, QueryRejection>,
) -> Response {
    let query = match decode_query(query).and_then(|query| list_query(subject(scoped), query)) {
        Ok(query) => query,
        Err(response) => return response.into_response(),
    };
    match state.store.list_accounts(query).await {
        Ok(page) => list_response(
            sdkwork_cloudrouter_router_service::ports::AdminUpstreamPage {
                items: page.items.into_iter().map(AccountResponse::from).collect(),
                page: page.page,
                page_size: page.page_size,
                total: page.total,
            },
        ),
        Err(error) => domain_error(error),
    }
}

async fn get_account(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(account_id): Path<String>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state.store.get_account(subject(scoped), account_id).await {
        Ok(Some(item)) => item_response(StatusCode::OK, AccountResponse::from(item)),
        Ok(None) => not_found("upstream account"),
        Err(error) => domain_error(error),
    }
}

async fn create_account(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    headers: HeaderMap,
    payload: Result<Json<AccountCreateRequest>, JsonRejection>,
) -> Response {
    let scoped = subject(scoped);
    let uuid = match idempotency_uuid(&headers, &scoped, ACCOUNT_CREATE_IDEMPOTENCY_SCOPE) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let command = match create_command(scoped, uuid, payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state.store.save_account(command).await {
        Ok(item) => item_response(StatusCode::CREATED, AccountResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

async fn update_account(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(account_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<AccountUpdateRequest>, JsonRejection>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let scoped = subject(scoped);
    let existing = match state.store.get_account(scoped.clone(), account_id).await {
        Ok(Some(item)) => item,
        Ok(None) => return not_found("upstream account"),
        Err(error) => return domain_error(error),
    };
    let command = match update_command(scoped, existing, expected_version, payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state.store.save_account(command).await {
        Ok(item) => item_response(StatusCode::OK, AccountResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

async fn delete_account(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(account_id): Path<String>,
    headers: HeaderMap,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .delete_account(
            subject(scoped),
            account_id,
            expected_version,
            requested_at(),
        )
        .await
    {
        Ok(true) => no_content_response(),
        Ok(false) => not_found("upstream account"),
        Err(error) => domain_error(error),
    }
}

async fn list_credentials(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(account_id): Path<String>,
    query: Result<Query<ListQuery>, QueryRejection>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let query = match decode_query(query).and_then(|query| list_query(subject(scoped), query)) {
        Ok(query) => query,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .list_account_credentials(query, account_id)
        .await
    {
        Ok(page) => list_response(
            sdkwork_cloudrouter_router_service::ports::AdminUpstreamPage {
                items: page
                    .items
                    .into_iter()
                    .map(CredentialResponse::from)
                    .collect(),
                page: page.page,
                page_size: page.page_size,
                total: page.total,
            },
        ),
        Err(error) => domain_error(error),
    }
}

async fn create_credential(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(account_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<CredentialCreateRequest>, JsonRejection>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let scoped = subject(scoped);
    let uuid = match idempotency_uuid(&headers, &scoped, account_id) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let command = match credential_command(scoped, account_id, uuid, payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state.store.create_account_credential(command).await {
        Ok(item) => item_response(StatusCode::CREATED, CredentialResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

async fn deactivate_credential(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path((account_id, credential_id)): Path<(String, String)>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let credential_id = match parse_id(credential_id, "credentialId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .deactivate_account_credential(subject(scoped), account_id, credential_id, requested_at())
        .await
    {
        Ok(true) => no_content_response(),
        Ok(false) => not_found("upstream account credential"),
        Err(error) => domain_error(error),
    }
}

/// 读取单条凭据的明文密钥，供管理面编辑场景显式调用。
///
/// 只有这个端点会把 `secret_ciphertext` 解密后下发；列表端点
/// （`GET .../credentials`）恒只返回 `maskedLabel`。
async fn reveal_credential_secret(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path((account_id, credential_id)): Path<(String, String)>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let credential_id = match parse_id(credential_id, "credentialId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .reveal_account_credential_secret(subject(scoped), account_id, credential_id)
        .await
    {
        Ok(item) => item_response(StatusCode::OK, CredentialSecretResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

/// 服务端重激活凭据：把源凭据的密钥克隆为新的启用行，源行保留作审计。
///
/// 本端点不下发任何明文；管理面显式明文读取只走
/// `reveal_credential_secret` 专用端点。
async fn reactivate_credential(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path((account_id, credential_id)): Path<(String, String)>,
    headers: HeaderMap,
    payload: Result<Json<CredentialReactivateRequest>, JsonRejection>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let credential_id = match parse_id(credential_id, "credentialId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let scoped = subject(scoped);
    let uuid = match idempotency_uuid(&headers, &scoped, account_id) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let credential_name =
        match required_text(payload.credential_name, "credentialName", MAX_NAME_LENGTH) {
            Ok(value) => value,
            Err(response) => return response.into_response(),
        };
    let priority = match non_negative_i32(payload.priority.unwrap_or(100), "priority") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .reactivate_account_credential(
            scoped,
            account_id,
            credential_id,
            uuid,
            credential_name,
            priority,
            requested_at(),
        )
        .await
    {
        Ok(item) => item_response(StatusCode::CREATED, CredentialResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

async fn discover_account_models(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    payload: Result<Json<AccountModelsDiscoverRequest>, JsonRejection>,
) -> Response {
    let payload = match decode_json(payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let supplier_id = match parse_id(payload.supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let account_id = match payload.account_id {
        Some(value) => match parse_id(value, "accountId") {
            Ok(value) => Some(value),
            Err(response) => return response.into_response(),
        },
        None => None,
    };
    let auth_method_code =
        match required_text(payload.auth_method_code, "authMethodCode", MAX_CODE_LENGTH) {
            Ok(value) => value,
            Err(response) => return response.into_response(),
        };
    let base_url = match optional_https_base_url(Some(payload.base_url), "baseUrl", 1) {
        Ok(Some(value)) => value,
        Ok(None) => {
            return problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.account.baseUrl.required",
                serde_json::Value::Null,
                "baseUrl is required",
            )
            .into_response();
        }
        Err(response) => return response.into_response(),
    };
    let api_key = match payload.api_key {
        Some(value) => {
            let trimmed = value.trim();
            if trimmed.is_empty() {
                None
            } else if trimmed.chars().count() > MAX_SECRET_LENGTH {
                return problem_keyed(
                    SdkWorkResultCode::InvalidParameter,
                    "validation.admin.upstream.account.apiKey.maxLength",
                    serde_json::json!({ "max": MAX_SECRET_LENGTH }),
                    format!("apiKey must be at most {MAX_SECRET_LENGTH} characters"),
                )
                .into_response();
            } else {
                Some(trimmed.to_owned())
            }
        }
        None => None,
    };
    if account_id.is_none() && api_key.is_none() {
        return problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.account.discover.credentialRequired",
            serde_json::Value::Null,
            "apiKey is required when discovering models without a saved account",
        )
        .into_response();
    }
    let timeout_ms = match verification_timeout_ms(payload.timeout_ms) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let command = DiscoverAdminUpstreamModelsCommand {
        subject: subject(scoped),
        supplier_id,
        account_id,
        auth_method_code,
        base_url,
        api_key,
        timeout_ms,
        requested_at: requested_at(),
    };
    match state.verifier.discover_models(command).await {
        Ok(item) => success_response(StatusCode::OK, AccountModelsDiscoverResponse::from(item)),
        Err(error) => model_discovery_error(error),
    }
}

async fn verify_account(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(account_id): Path<String>,
    payload: Result<Json<AccountVerifyRequest>, JsonRejection>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let timeout_ms = match verification_timeout_ms(payload.timeout_ms) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let command = VerifyAdminUpstreamAccountCommand {
        subject: subject(scoped),
        account_id,
        endpoint_id: match payload.endpoint_id {
            Some(value) => match parse_id(value, "endpointId") {
                Ok(value) => Some(value),
                Err(response) => return response.into_response(),
            },
            None => None,
        },
        credential_id: match payload.credential_id {
            Some(value) => match parse_id(value, "credentialId") {
                Ok(value) => Some(value),
                Err(response) => return response.into_response(),
            },
            None => None,
        },
        timeout_ms,
        requested_at: requested_at(),
    };
    match state.verifier.verify_account(command).await {
        Ok(item) => item_response(StatusCode::OK, AccountVerificationResponse::from(item)),
        Err(error) => verification_error(error),
    }
}

async fn list_resources(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(account_id): Path<String>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .list_account_resources(subject(scoped), account_id)
        .await
    {
        Ok(items) => bounded_list_response(items.into_iter().map(ResourceResponse::from).collect()),
        Err(error) => domain_error(error),
    }
}

async fn replace_resources(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(account_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<AccountResourceReplaceRequest>, JsonRejection>,
) -> Response {
    let account_id = match parse_id(account_id, "accountId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let items = match decode_json(payload).and_then(resource_inputs) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .replace_account_resources(
            subject(scoped),
            account_id,
            expected_version,
            items,
            requested_at(),
        )
        .await
    {
        Ok(items) => collection_item_response(
            account_id,
            items.into_iter().map(ResourceResponse::from).collect(),
        ),
        Err(error) => domain_error(error),
    }
}

fn resource_inputs(
    request: AccountResourceReplaceRequest,
) -> RequestResult<Vec<AdminUpstreamResourceInput>> {
    if request.items.len() > 200 {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.account.resources.maxItems",
            serde_json::json!({ "max": 200 }),
            "at most 200 resources are allowed",
        ));
    }
    request
        .items
        .into_iter()
        .map(|item| {
            let resource_code = optional_text(item.resource_code, "resourceCode", MAX_CODE_LENGTH)?
                .unwrap_or_default();
            let resource_group_code = optional_text(
                item.resource_group_code,
                "resourceGroupCode",
                MAX_CODE_LENGTH,
            )?
            .unwrap_or_default();
            if resource_code.is_empty() == resource_group_code.is_empty() {
                return Err(problem_keyed(
                    SdkWorkResultCode::InvalidParameter,
                    "validation.admin.upstream.resource.codeGroup.oneOf",
                    serde_json::Value::Null,
                    "exactly one of resourceCode or resourceGroupCode is required",
                ));
            }
            let grant_type = item.grant_type.unwrap_or_else(|| "allow".to_owned());
            if !matches!(grant_type.as_str(), "allow" | "deny") {
                return Err(problem_keyed(
                    SdkWorkResultCode::InvalidParameter,
                    "validation.admin.upstream.resource.grantType.enum",
                    serde_json::json!({ "allowed": ["allow", "deny"] }),
                    "grantType must be allow or deny",
                ));
            }
            Ok(AdminUpstreamResourceInput {
                resource_code,
                resource_group_code,
                grant_type,
                priority: non_negative_i32(item.priority.unwrap_or(0), "priority")?,
                status: status(item.status.unwrap_or(1))?,
            })
        })
        .collect()
}

fn verification_timeout_ms(value: Option<u64>) -> RequestResult<u64> {
    let value = value.unwrap_or(10_000);
    if !(100..=30_000).contains(&value) {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.account.timeoutMs.range",
            serde_json::json!({ "min": 100, "max": 30_000 }),
            "timeoutMs must be between 100 and 30000",
        ));
    }
    Ok(value)
}

/// 自动生成唯一账号代码：account-<16位随机hex>。
/// 数据库唯一索引（tenant+org+account_code）兜底保证唯一性。
fn generate_account_code() -> RequestResult<String> {
    let mut bytes = [0u8; 8];
    getrandom::fill(&mut bytes).map_err(|error| {
        problem(
            SdkWorkResultCode::InternalError,
            format!("failed to generate account code: {error}"),
        )
    })?;
    Ok(format!("account-{:016x}", u64::from_be_bytes(bytes)))
}

/// Validates the organization scope of a new upstream account. Every account
/// created through the admin API is organization-scoped: the verified admin
/// subject organization is authoritative and must be positive, and an explicit
/// body organizationId is accepted only as a matching assertion, never as a
/// cross-organization selector.
fn resolve_account_organization_id(
    tenant_id: i64,
    subject_organization_id: i64,
    requested_organization_id: Option<String>,
) -> RequestResult<i64> {
    if tenant_id <= 0 || subject_organization_id <= 0 {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.account.organizationId.required",
            serde_json::Value::Null,
            "upstream accounts require a verified positive organization scope",
        ));
    }
    if let Some(requested) = requested_organization_id {
        let requested = parse_id(requested, "organizationId")?;
        if requested != subject_organization_id {
            return Err(problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.account.organizationId.mismatch",
                serde_json::json!({ "organizationId": requested }),
                "organizationId must equal the authenticated organization scope",
            ));
        }
    }
    Ok(subject_organization_id)
}

/// Resolves persisted billing participation for the account organization.
/// Only tenant-global (`organization_id = 0`) accounts may deduct Token Bank;
/// organization-scoped accounts never participate in Token Bank billing and
/// reject an explicit `true`, while omitted/false normalize to `false`.
fn resolve_account_billing_enabled(
    organization_id: i64,
    requested: Option<bool>,
) -> RequestResult<Option<bool>> {
    if organization_id != 0 {
        if requested == Some(true) {
            return Err(problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.account.billingEnabled.organizationScoped",
                serde_json::json!({ "organizationId": organization_id }),
                "organization-scoped accounts serve organization statistics only and cannot participate in Token Bank billing",
            ));
        }
        return Ok(Some(false));
    }
    Ok(requested)
}

/// Validates that an update cannot move an account across organizations and
/// that an explicit organizationId assertion matches the stored scope.
fn validate_account_organization_scope(
    subject_organization_id: i64,
    existing_organization_id: i64,
    requested_organization_id: Option<String>,
) -> RequestResult<()> {
    if existing_organization_id != subject_organization_id {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.account.organizationId.mismatch",
            serde_json::json!({ "organizationId": existing_organization_id }),
            "upstream account organization scope does not match the authenticated organization",
        ));
    }
    if let Some(requested) = requested_organization_id {
        let requested = parse_id(requested, "organizationId")?;
        if requested != existing_organization_id {
            return Err(problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.account.organizationId.mismatch",
                serde_json::json!({ "organizationId": requested }),
                "organizationId is immutable and must equal the account organization scope",
            ));
        }
    }
    Ok(())
}

fn create_command(
    subject: sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
    uuid: String,
    request: AccountCreateRequest,
) -> RequestResult<SaveAdminUpstreamAccountCommand> {
    let organization_id = resolve_account_organization_id(
        subject.tenant_id,
        subject.organization_id,
        request.organization_id,
    )?;
    let billing_enabled =
        resolve_account_billing_enabled(organization_id, request.billing_enabled)?;
    Ok(SaveAdminUpstreamAccountCommand {
        subject,
        account_id: None,
        expected_version: None,
        uuid,
        supplier_id: parse_id(request.supplier_id, "supplierId")?,
        preferred_endpoint_id: request
            .preferred_endpoint_id
            .map(|value| parse_id(value, "preferredEndpointId"))
            .transpose()?,
        default_base_url: optional_https_base_url(
            request.default_base_url,
            "defaultBaseUrl",
            request.environment.unwrap_or(1),
        )?,
        protocols: account_protocol_configs(request.protocols)?,
        account_code: match request.account_code {
            Some(value) => required_text(value, "accountCode", MAX_CODE_LENGTH)?,
            None => generate_account_code()?,
        },
        account_name: required_text(request.account_name, "accountName", MAX_NAME_LENGTH)?,
        account_type: required_text(
            request
                .account_type
                .unwrap_or_else(|| "standard".to_owned()),
            "accountType",
            32,
        )?,
        auth_method_code: required_text(
            request.auth_method_code,
            "authMethodCode",
            MAX_CODE_LENGTH,
        )?,
        external_account_id: optional_text(
            request.external_account_id,
            "externalAccountId",
            MAX_CODE_LENGTH,
        )?,
        environment: request.environment,
        region_code: optional_text(request.region_code, "regionCode", MAX_CODE_LENGTH)?,
        quota_limit: request
            .quota_limit
            .map(|value| non_negative_decimal(value, "quotaLimit"))
            .transpose()?,
        upstream_balance_currency: optional_text(
            request.upstream_balance_currency,
            "upstreamBalanceCurrency",
            10,
        )?,
        contract_cost_multiplier: positive_decimal(
            request
                .contract_cost_multiplier
                .unwrap_or_else(|| "1".to_owned()),
            "contractCostMultiplier",
        )?,
        rpm_limit: non_negative_i64(request.rpm_limit, "rpmLimit")?,
        timeout_ms: positive_i32(request.timeout_ms, "timeoutMs")?,
        status: status(request.status.unwrap_or(1))?,
        billing_mode: normalize_billing_mode(request.billing_mode.as_deref()),
        billing_enabled,
        mock_enabled: request.mock_enabled,
        model_blacklist: model_list("account", request.model_blacklist)?,
        model_whitelist: model_list("account", request.model_whitelist)?,
        api_key: optional_text(request.api_key, "apiKey", MAX_SECRET_LENGTH)?,
        memberships: Some(create_memberships(request.memberships)?),
        requested_at: requested_at(),
    })
}

fn create_memberships(
    inputs: Option<Vec<AccountMembershipInput>>,
) -> RequestResult<Vec<AdminUpstreamAccountMembershipInput>> {
    let Some(inputs) = inputs else {
        return Ok(Vec::new());
    };
    if inputs.len() > 100 {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.field.maxItems",
            serde_json::json!({ "field": "memberships", "max": 100 }),
            "memberships must contain at most 100 items",
        ));
    }
    let mut seen = std::collections::HashSet::new();
    inputs
        .into_iter()
        .map(|item| {
            let group_id = parse_id(item.group_id, "groupId")?;
            if !seen.insert(group_id) {
                return Err(problem(
                    SdkWorkResultCode::InvalidParameter,
                    "memberships must not contain duplicate groupId entries",
                ));
            }
            Ok(AdminUpstreamAccountMembershipInput {
                group_id,
                priority: non_negative_i32(item.priority.unwrap_or(100), "priority")?,
                routing_weight: non_negative_i32(
                    item.routing_weight.unwrap_or(100),
                    "routingWeight",
                )?,
                enabled: item.enabled.unwrap_or(true),
                supported_models: model_list("account", item.supported_models)?,
            })
        })
        .collect()
}

/// 账号级协议覆盖：与供应商 `protocols` 结构一致，但可空（0 个 = 继承供应商配置）。
/// 上限 MAX_PROTOCOLS 个，protocolCode 必须可解析且不重复。
fn account_protocol_configs(
    inputs: Option<Vec<ProtocolConfigInput>>,
) -> RequestResult<Vec<AdminLlmProtocolConfig>> {
    let Some(inputs) = inputs else {
        return Ok(Vec::new());
    };
    if inputs.len() > MAX_PROTOCOLS {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.account.protocols.maxItems",
            serde_json::json!({ "field": "protocols", "max": MAX_PROTOCOLS }),
            format!("protocols must contain at most {MAX_PROTOCOLS} items"),
        ));
    }
    let mut seen = std::collections::HashSet::new();
    let mut configs = Vec::with_capacity(inputs.len());
    for input in inputs {
        let config = parse_protocol_config(input)?;
        if !seen.insert(config.protocol_code) {
            return Err(problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.account.protocols.unique",
                serde_json::json!({ "protocolCode": config.protocol_code.as_str() }),
                "protocols must not contain duplicate protocolCode entries",
            ));
        }
        configs.push(config);
    }
    Ok(configs)
}

fn deserialize_preferred_endpoint<'de, D>(
    deserializer: D,
) -> Result<Option<Option<String>>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    // 普通 serde 的 Option<Option<T>> 无法区分「字段缺省」与「显式 null」（两者都折叠为外层 None），
    // 这里自定义反序列化：null → Some(None)（显式清除）；字符串 → Some(Some(id))（设置）；
    // 字段缺省由 #[serde(default)] 提供外层 None（保持当前值）。
    Option::<String>::deserialize(deserializer).map(Some)
}

fn update_command(
    subject: sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
    existing: AdminUpstreamAccountItem,
    expected_version: i64,
    request: AccountUpdateRequest,
) -> RequestResult<SaveAdminUpstreamAccountCommand> {
    validate_account_organization_scope(
        subject.organization_id,
        existing.organization_id,
        request.organization_id,
    )?;
    let billing_enabled =
        resolve_account_billing_enabled(existing.organization_id, request.billing_enabled)?;
    Ok(SaveAdminUpstreamAccountCommand {
        subject,
        account_id: Some(existing.id),
        expected_version: Some(expected_version),
        uuid: existing.uuid,
        supplier_id: request
            .supplier_id
            .map(|value| parse_id(value, "supplierId"))
            .transpose()?
            .unwrap_or(existing.supplier_id),
        preferred_endpoint_id: match request.preferred_endpoint_id {
            // 字段缺省：保持当前首选端点（不视为新绑定，避免既有失效引用阻塞无关字段的编辑）
            None => existing.preferred_endpoint_id,
            // 显式 null：清除首选端点，恢复为按可用端点自动路由
            Some(None) => None,
            Some(Some(value)) => Some(parse_id(value, "preferredEndpointId")?),
        },
        default_base_url: match request.default_base_url {
            // 缺省：保持当前账号默认 Base URL；空串 = 清除（继承供应商默认）
            Some(value) => optional_https_base_url(
                Some(value),
                "defaultBaseUrl",
                request
                    .environment
                    .unwrap_or(existing.environment.unwrap_or(1)),
            )?,
            None => existing.default_base_url,
        },
        protocols: match request.protocols {
            // 缺省：保持当前协议覆盖；空数组 = 清除全部协议覆盖（继承供应商配置）
            Some(inputs) => account_protocol_configs(Some(inputs))?,
            None => existing.protocols,
        },
        account_code: existing.account_code,
        account_name: request
            .account_name
            .map(|value| required_text(value, "accountName", MAX_NAME_LENGTH))
            .transpose()?
            .unwrap_or(existing.account_name),
        account_type: request
            .account_type
            .map(|value| required_text(value, "accountType", 32))
            .transpose()?
            .unwrap_or(existing.account_type),
        auth_method_code: request
            .auth_method_code
            .map(|value| required_text(value, "authMethodCode", MAX_CODE_LENGTH))
            .transpose()?
            .unwrap_or(existing.auth_method_code),
        external_account_id: match request.external_account_id {
            Some(value) => optional_text(Some(value), "externalAccountId", MAX_CODE_LENGTH)?,
            None => existing.external_account_id,
        },
        environment: request.environment.or(existing.environment),
        region_code: match request.region_code {
            Some(value) => optional_text(Some(value), "regionCode", MAX_CODE_LENGTH)?,
            None => existing.region_code,
        },
        quota_limit: match request.quota_limit {
            Some(value) => Some(non_negative_decimal(value, "quotaLimit")?),
            None => existing.quota_limit,
        },
        upstream_balance_currency: match request.upstream_balance_currency {
            Some(value) => optional_text(Some(value), "upstreamBalanceCurrency", 10)?,
            None => existing.upstream_balance_currency,
        },
        contract_cost_multiplier: request
            .contract_cost_multiplier
            .map(|value| positive_decimal(value, "contractCostMultiplier"))
            .transpose()?
            .unwrap_or(existing.contract_cost_multiplier),
        rpm_limit: match request.rpm_limit {
            Some(value) => non_negative_i64(Some(value), "rpmLimit")?,
            None => existing.rpm_limit,
        },
        timeout_ms: match request.timeout_ms {
            Some(value) => positive_i32(Some(value), "timeoutMs")?,
            None => existing.timeout_ms,
        },
        status: status(request.status.unwrap_or(existing.status))?,
        billing_mode: normalize_billing_mode(Some(
            request
                .billing_mode
                .as_deref()
                .unwrap_or(existing.billing_mode.as_str()),
        )),
        billing_enabled,
        mock_enabled: request.mock_enabled,
        model_blacklist: match request.model_blacklist {
            Some(values) => model_list("account", Some(values))?,
            None => existing.model_blacklist,
        },
        model_whitelist: match request.model_whitelist {
            Some(values) => model_list("account", Some(values))?,
            None => existing.model_whitelist,
        },
        api_key: None,
        memberships: match request.memberships {
            Some(inputs) => Some(create_memberships(Some(inputs))?),
            None => None,
        },
        requested_at: requested_at(),
    })
}

fn credential_command(
    subject: sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
    account_id: i64,
    uuid: String,
    request: CredentialCreateRequest,
) -> RequestResult<CreateAdminUpstreamAccountCredentialCommand> {
    let secret = required_text(request.secret, "secret", MAX_SECRET_LENGTH)?;
    let expires_at = optional_text(request.expires_at, "expiresAt", 64)?;
    if expires_at
        .as_deref()
        .is_some_and(|value| parse_datetime(value, None).is_none())
    {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.credential.expiresAt.timestamp",
            serde_json::Value::Null,
            "expiresAt must be an RFC 3339 timestamp",
        ));
    }
    Ok(CreateAdminUpstreamAccountCredentialCommand {
        subject,
        account_id,
        uuid,
        credential_name: required_text(request.credential_name, "credentialName", MAX_NAME_LENGTH)?,
        secret,
        priority: non_negative_i32(request.priority.unwrap_or(100), "priority")?,
        expires_at,
        requested_at: requested_at(),
    })
}

fn non_negative_decimal(value: String, field: &str) -> RequestResult<String> {
    let value = required_text(value, field, 64)?;
    let parsed =
        sdkwork_cloudrouter_router_service::domain::DecimalValue::parse(&value).map_err(|_| {
            problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.field.nonNegativeDecimal",
                serde_json::json!({ "field": field }),
                format!("{field} must be a non-negative decimal"),
            )
        })?;
    if parsed < sdkwork_cloudrouter_router_service::domain::DecimalValue::ZERO {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.field.nonNegative",
            serde_json::json!({ "field": field }),
            format!("{field} must be non-negative"),
        ));
    }
    Ok(value)
}

fn status(value: i32) -> RequestResult<i32> {
    if !matches!(value, 0 | 1) {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.status.enum",
            serde_json::json!({ "allowed": [0, 1] }),
            "status must be 0 or 1",
        ));
    }
    Ok(value)
}

fn non_negative_i64(value: Option<i64>, field: &str) -> RequestResult<Option<i64>> {
    if value.is_some_and(|value| value < 0) {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.field.nonNegative",
            serde_json::json!({ "field": field }),
            format!("{field} must be non-negative"),
        ));
    }
    Ok(value)
}

fn non_negative_i32(value: i32, field: &str) -> RequestResult<i32> {
    if value < 0 {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.field.nonNegative",
            serde_json::json!({ "field": field }),
            format!("{field} must be non-negative"),
        ));
    }
    Ok(value)
}

fn positive_i32(value: Option<i32>, field: &str) -> RequestResult<Option<i32>> {
    if value.is_some_and(|value| value <= 0) {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.field.positive",
            serde_json::json!({ "field": field }),
            format!("{field} must be positive"),
        ));
    }
    Ok(value)
}

impl From<AdminUpstreamAccountItem> for AccountResponse {
    fn from(item: AdminUpstreamAccountItem) -> Self {
        Self {
            id: item.id.to_string(),
            uuid: item.uuid,
            organization_id: item.organization_id.to_string(),
            supplier_id: item.supplier_id.to_string(),
            supplier_code: item.supplier_code,
            preferred_endpoint_id: item.preferred_endpoint_id.map(|value| value.to_string()),
            default_base_url: item.default_base_url,
            protocols: item.protocols,
            account_code: item.account_code,
            account_name: item.account_name,
            account_type: item.account_type,
            auth_method_code: item.auth_method_code,
            external_account_id: item.external_account_id,
            environment: item.environment,
            region_code: item.region_code,
            quota_limit: item.quota_limit,
            quota_used: item.quota_used,
            upstream_balance_amount: item.upstream_balance_amount,
            upstream_balance_currency: item.upstream_balance_currency,
            contract_cost_multiplier: item.contract_cost_multiplier,
            rpm_limit: item.rpm_limit.map(|value| value.to_string()),
            timeout_ms: item.timeout_ms,
            billing_mode: item.billing_mode,
            billing_enabled: item.billing_enabled && item.organization_id == 0,
            mock_enabled: item.mock_enabled,
            has_active_credential: item.has_active_credential,
            test_passed: item.test_passed,
            last_tested_at: item.last_tested_at,
            model_blacklist: item
                .model_blacklist
                .into_iter()
                .map(|entry| ModelListEntryResponse {
                    vendor_code: entry.vendor_code,
                    models: entry.models,
                })
                .collect(),
            model_whitelist: item
                .model_whitelist
                .into_iter()
                .map(|entry| ModelListEntryResponse {
                    vendor_code: entry.vendor_code,
                    models: entry.models,
                })
                .collect(),
            group_ids: item
                .group_ids
                .into_iter()
                .map(|id| id.to_string())
                .collect(),
            memberships: item
                .memberships
                .into_iter()
                .map(|membership| AccountMembershipResponse {
                    id: membership.id.to_string(),
                    account_group_id: membership.account_group_id.to_string(),
                    priority: membership.priority,
                    routing_weight: membership.routing_weight,
                    enabled: membership.enabled,
                    status: membership.status,
                    supported_models: membership
                        .supported_models
                        .into_iter()
                        .map(|entry| ModelListEntryResponse {
                            vendor_code: entry.vendor_code,
                            models: entry.models,
                        })
                        .collect(),
                })
                .collect(),
            health_status: item.health_status,
            status: item.status,
            version: item.version.to_string(),
            updated_at: item.updated_at,
        }
    }
}

impl From<AdminUpstreamAccountCredentialItem> for CredentialResponse {
    fn from(item: AdminUpstreamAccountCredentialItem) -> Self {
        Self {
            id: item.id.to_string(),
            auth_method_code: item.auth_method_code,
            credential_name: item.credential_name,
            masked_label: item.masked_label,
            credential_version: item.credential_version.to_string(),
            priority: item.priority,
            is_active: item.is_active,
            expires_at: item.expires_at,
            last_rotated_at: item.last_rotated_at,
            last_verified_at: item.last_verified_at,
            last_used_at: item.last_used_at,
            status: item.status,
        }
    }
}

impl From<AdminUpstreamAccountCredentialSecretItem> for CredentialSecretResponse {
    fn from(item: AdminUpstreamAccountCredentialSecretItem) -> Self {
        Self {
            id: item.id.to_string(),
            account_id: item.account_id.to_string(),
            credential_name: item.credential_name,
            auth_method_code: item.auth_method_code,
            masked_label: item.masked_label,
            credential_version: item.credential_version.to_string(),
            is_active: item.is_active,
            status: item.status,
            secret: item.secret,
        }
    }
}

impl From<AdminUpstreamAccountVerificationItem> for AccountVerificationResponse {
    fn from(item: AdminUpstreamAccountVerificationItem) -> Self {
        let account_id = item.account_id.to_string();
        Self {
            id: account_id.clone(),
            account_id,
            supplier_code: item.supplier_code,
            endpoint_id: item.endpoint_id.to_string(),
            credential_id: item.credential_id.to_string(),
            success: item.success,
            status_code: item.status_code,
            latency_ms: item.latency_ms.to_string(),
            verified_at: item.verified_at,
            message: item.message,
        }
    }
}

impl From<AdminUpstreamModelDiscoveryItem> for AccountModelsDiscoverResponse {
    fn from(item: AdminUpstreamModelDiscoveryItem) -> Self {
        Self {
            supplier_id: item.supplier_id.to_string(),
            supplier_code: item.supplier_code,
            account_id: item.account_id.map(|value| value.to_string()),
            auth_method_code: item.auth_method_code,
            base_url: item.base_url,
            models: item.models,
            status_code: item.status_code,
            latency_ms: item.latency_ms.to_string(),
            discovered_at: item.discovered_at,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sdkwork_cloudrouter_router_service::ports::{
        AdminUpstreamAccountMembershipItem, AdminUpstreamModelListEntry, LlmProtocolCode,
    };

    #[test]
    fn generated_account_code_matches_expected_format() {
        let code = generate_account_code().unwrap();
        assert!(code.starts_with("account-"));
        assert_eq!("account-".len() + 16, code.len());
        assert!(code["account-".len()..]
            .chars()
            .all(|c| c.is_ascii_hexdigit()));
    }

    #[test]
    fn verification_timeout_enforces_public_contract_bounds() {
        assert_eq!(10_000, verification_timeout_ms(None).unwrap());
        assert_eq!(100, verification_timeout_ms(Some(100)).unwrap());
        assert_eq!(30_000, verification_timeout_ms(Some(30_000)).unwrap());
        assert_eq!(
            StatusCode::BAD_REQUEST,
            verification_timeout_ms(Some(99))
                .unwrap_err()
                .into_response()
                .status()
        );
        assert_eq!(
            StatusCode::BAD_REQUEST,
            verification_timeout_ms(Some(30_001))
                .unwrap_err()
                .into_response()
                .status()
        );
    }

    #[test]
    fn discovery_response_exposes_only_metadata_and_model_ids() {
        let response = AccountModelsDiscoverResponse::from(AdminUpstreamModelDiscoveryItem {
            supplier_id: 4,
            supplier_code: "openai".to_owned(),
            account_id: Some(11),
            auth_method_code: "api_key".to_owned(),
            base_url: "https://api.openai.com/v1".to_owned(),
            models: vec!["gpt-4o".to_owned(), "gpt-4o-mini".to_owned()],
            status_code: 200,
            latency_ms: 25,
            discovered_at: "2026-12-24T00:00:00Z".to_owned(),
        });
        let payload = serde_json::to_value(response).unwrap();
        let serialized = payload.to_string();

        assert_eq!("4", payload["supplierId"]);
        assert_eq!("11", payload["accountId"]);
        assert_eq!("25", payload["latencyMs"]);
        assert_eq!(
            serde_json::json!(["gpt-4o", "gpt-4o-mini"]),
            payload["models"]
        );
        assert!(!serialized.contains("apiKey"));
        assert!(!serialized.contains("\"secret\""));
    }

    #[test]
    fn account_response_includes_memberships_for_list_assembly() {
        let response = AccountResponse::from(AdminUpstreamAccountItem {
            id: 9,
            uuid: "account-uuid".to_owned(),
            organization_id: 2,
            supplier_id: 11,
            supplier_code: "openai".to_owned(),
            preferred_endpoint_id: None,
            default_base_url: None,
            protocols: Vec::new(),
            account_code: "openai-default".to_owned(),
            account_name: "OpenAI Default".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: None,
            quota_limit: None,
            quota_used: None,
            upstream_balance_amount: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: "1".to_owned(),
            rpm_limit: None,
            timeout_ms: None,
            billing_mode: "prepay".to_owned(),
            billing_enabled: true,
            mock_enabled: false,
            has_active_credential: true,
            test_passed: true,
            last_tested_at: Some("2026-12-28T11:59:00.000Z".to_owned()),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            group_ids: vec![41],
            memberships: vec![AdminUpstreamAccountMembershipItem {
                id: 77,
                account_group_id: 41,
                priority: 10,
                routing_weight: 120,
                enabled: true,
                status: 1,
                supported_models: vec![AdminUpstreamModelListEntry {
                    vendor_code: "openai".to_owned(),
                    models: vec!["gpt-4.1".to_owned()],
                }],
            }],
            health_status: 1,
            status: 1,
            version: 3,
            updated_at: "2026-12-28T12:00:00.000Z".to_owned(),
        });
        let payload = serde_json::to_value(response).unwrap();

        assert_eq!(serde_json::json!(["41"]), payload["groupIds"]);
        assert_eq!("2", payload["organizationId"]);
        assert_eq!(false, payload["billingEnabled"]);
        assert_eq!(true, payload["hasActiveCredential"]);
        assert_eq!(true, payload["testPassed"]);
        assert_eq!("2026-12-28T11:59:00.000Z", payload["lastTestedAt"]);
        assert_eq!("prepay", payload["billingMode"]);
        assert_eq!("77", payload["memberships"][0]["id"]);
        assert_eq!("41", payload["memberships"][0]["accountGroupId"]);
        assert_eq!(10, payload["memberships"][0]["priority"]);
        assert_eq!(120, payload["memberships"][0]["routingWeight"]);
        assert_eq!(true, payload["memberships"][0]["enabled"]);
        assert_eq!(1, payload["memberships"][0]["status"]);
        assert_eq!(
            "openai",
            payload["memberships"][0]["supportedModels"][0]["vendorCode"]
        );
        assert_eq!(
            serde_json::json!(["gpt-4.1"]),
            payload["memberships"][0]["supportedModels"][0]["models"]
        );
    }

    #[test]
    fn verification_response_exposes_metadata_without_secret_material() {
        let response = AccountVerificationResponse::from(AdminUpstreamAccountVerificationItem {
            account_id: 11,
            supplier_code: "openai".to_owned(),
            endpoint_id: 12,
            credential_id: 13,
            success: false,
            status_code: Some(401),
            latency_ms: 25,
            verified_at: "2026-07-28T12:00:00Z".to_owned(),
            message: "upstream provider rejected the configured credential".to_owned(),
        });
        let payload = serde_json::to_value(response).unwrap();
        let serialized = payload.to_string();

        assert_eq!("11", payload["id"]);
        assert_eq!(payload["accountId"], payload["id"]);
        assert_eq!("13", payload["credentialId"]);
        assert!(!serialized.contains("credentialRef"));
        assert!(!serialized.contains("rawSecret"));
        assert!(!serialized.contains("\"secret\""));
    }

    /// 列表响应必须保持掩码元数据，绝不泄漏明文。
    ///
    /// 管理面编辑场景走 `reveal_credential_secret` 专用端点；列表端点一旦也
    /// 带上明文，分页缓存、批量查询与 devtools 网络记录都会变成明文泄漏面。
    #[test]
    fn credential_list_response_exposes_only_masked_secret_metadata() {
        let response = CredentialResponse::from(AdminUpstreamAccountCredentialItem {
            id: 13,
            auth_method_code: "api-key".to_owned(),
            credential_name: "primary".to_owned(),
            masked_label: Some("sk-****1234".to_owned()),
            credential_version: 1,
            priority: 100,
            is_active: true,
            expires_at: None,
            last_rotated_at: None,
            last_verified_at: None,
            last_used_at: None,
            status: 1,
        });
        let payload = serde_json::to_value(response).unwrap();
        let serialized = payload.to_string();

        assert_eq!("sk-****1234", payload["maskedLabel"]);
        assert!(!serialized.contains("rawSecret"));
        assert!(!serialized.contains("secretCiphertext"));
        assert!(!serialized.contains("\"secret\""));
    }

    /// 明文读取端点返回解密后的密钥，并保留掩码作为对照元数据。
    #[test]
    fn credential_secret_response_returns_decrypted_secret() {
        let response = CredentialSecretResponse::from(AdminUpstreamAccountCredentialSecretItem {
            id: 13,
            account_id: 11,
            credential_name: "primary".to_owned(),
            auth_method_code: "api-key".to_owned(),
            masked_label: Some("sk-****1234".to_owned()),
            credential_version: 1,
            is_active: true,
            status: 1,
            secret: "sk-live-1234abcd".to_owned(),
        });
        let payload = serde_json::to_value(response).unwrap();
        let serialized = payload.to_string();

        assert_eq!("13", payload["id"]);
        assert_eq!("11", payload["accountId"]);
        assert_eq!("sk-live-1234abcd", payload["secret"]);
        assert_eq!("sk-****1234", payload["maskedLabel"]);
        // 密文与密钥标识绝不离开服务端。
        assert!(!serialized.contains("secretCiphertext"));
        assert!(!serialized.contains("secretKeyId"));
        assert!(!serialized.contains("rawSecret"));
    }

    #[test]
    fn update_request_distinguishes_absent_null_and_value_preferred_endpoint() {
        let absent = serde_json::from_str::<AccountUpdateRequest>("{}").expect("empty update");
        assert_eq!(None, absent.preferred_endpoint_id);

        let cleared =
            serde_json::from_str::<AccountUpdateRequest>(r#"{"preferredEndpointId":null}"#)
                .expect("explicit null update");
        assert_eq!(Some(None), cleared.preferred_endpoint_id);

        let rebound =
            serde_json::from_str::<AccountUpdateRequest>(r#"{"preferredEndpointId":"42"}"#)
                .expect("rebound update");
        assert_eq!(Some(Some("42".to_owned())), rebound.preferred_endpoint_id);
    }

    #[test]
    fn update_command_resolves_preferred_endpoint_keep_clear_and_set() {
        let subject = sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject {
            tenant_id: 1,
            organization_id: 2,
            operator_id: 3,
            operator_type: 1,
        };
        let existing = AdminUpstreamAccountItem {
            id: 9,
            uuid: "account-uuid".to_owned(),
            organization_id: 2,
            supplier_id: 11,
            supplier_code: "openai".to_owned(),
            preferred_endpoint_id: Some(101),
            default_base_url: Some("https://api.openai.com/v1".to_owned()),
            protocols: vec![AdminLlmProtocolConfig {
                protocol_code: LlmProtocolCode::OpenaiChatCompletions,
                base_url: "https://api.openai.com/v1".to_owned(),
            }],
            account_code: "openai-main".to_owned(),
            account_name: "OpenAI main".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: None,
            quota_limit: None,
            quota_used: None,
            upstream_balance_amount: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: "1.000000000000".to_owned(),
            rpm_limit: None,
            timeout_ms: None,
            billing_mode: "prepay".to_owned(),
            billing_enabled: true,
            mock_enabled: false,
            has_active_credential: true,
            test_passed: true,
            last_tested_at: Some("2026-12-28T11:59:00.000Z".to_owned()),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            group_ids: Vec::new(),
            memberships: Vec::new(),
            health_status: 1,
            status: 1,
            version: 3,
            updated_at: "2026-07-28T12:00:00.000Z".to_owned(),
        };

        let kept = update_command(
            subject.clone(),
            existing.clone(),
            3,
            AccountUpdateRequest {
                supplier_id: None,
                organization_id: None,
                preferred_endpoint_id: None,
                default_base_url: None,
                protocols: None,
                account_name: None,
                account_type: None,
                auth_method_code: None,
                external_account_id: None,
                environment: None,
                region_code: None,
                quota_limit: None,
                upstream_balance_currency: None,
                contract_cost_multiplier: None,
                rpm_limit: None,
                timeout_ms: None,
                status: None,

                billing_mode: None,
                billing_enabled: None,
                mock_enabled: None,
                model_blacklist: None,
                model_whitelist: None,
                memberships: None,
            },
        )
        .expect("keep preferred endpoint");
        assert_eq!(Some(101), kept.preferred_endpoint_id);
        assert_eq!(
            Some("https://api.openai.com/v1".to_owned()),
            kept.default_base_url
        );
        assert_eq!(1, kept.protocols.len());

        let cleared = update_command(
            subject.clone(),
            existing.clone(),
            3,
            AccountUpdateRequest {
                supplier_id: None,
                organization_id: None,
                preferred_endpoint_id: Some(None),
                default_base_url: Some(String::new()),
                protocols: Some(Vec::new()),
                account_name: None,
                account_type: None,
                auth_method_code: None,
                external_account_id: None,
                environment: None,
                region_code: None,
                quota_limit: None,
                upstream_balance_currency: None,
                contract_cost_multiplier: None,
                rpm_limit: None,
                timeout_ms: None,
                status: None,

                billing_mode: None,
                billing_enabled: None,
                mock_enabled: None,
                model_blacklist: None,
                model_whitelist: None,
                memberships: None,
            },
        )
        .expect("clear preferred endpoint");
        assert_eq!(None, cleared.preferred_endpoint_id);
        assert_eq!(None, cleared.default_base_url);
        assert!(cleared.protocols.is_empty());

        let rebound = update_command(
            subject,
            existing,
            3,
            AccountUpdateRequest {
                supplier_id: None,
                organization_id: None,
                preferred_endpoint_id: Some(Some("202".to_owned())),
                default_base_url: None,
                protocols: None,
                account_name: None,
                account_type: None,
                auth_method_code: None,
                external_account_id: None,
                environment: None,
                region_code: None,
                quota_limit: None,
                upstream_balance_currency: None,
                contract_cost_multiplier: None,
                rpm_limit: None,
                timeout_ms: None,
                status: None,

                billing_mode: None,
                billing_enabled: None,
                mock_enabled: None,
                model_blacklist: None,
                model_whitelist: None,
                memberships: None,
            },
        )
        .expect("rebind preferred endpoint");
        assert_eq!(Some(202), rebound.preferred_endpoint_id);
    }

    #[test]
    fn account_creation_requires_organization_scope_and_accepts_billing_participation() {
        let subject = sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject {
            tenant_id: 1,
            organization_id: 2,
            operator_id: 3,
            operator_type: 1,
        };
        let base_request = || AccountCreateRequest {
            supplier_id: "11".to_owned(),
            organization_id: None,
            preferred_endpoint_id: None,
            default_base_url: Some("https://relay.example.com/v1".to_owned()),
            protocols: None,
            account_code: None,
            account_name: "Relay account".to_owned(),
            account_type: None,
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: None,
            quota_limit: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: None,
            rpm_limit: None,
            timeout_ms: None,
            status: None,
            billing_mode: None,
            billing_enabled: None,
            mock_enabled: None,
            model_blacklist: None,
            model_whitelist: None,
            api_key: None,
            memberships: None,
        };

        let mut tenant_wide = subject.clone();
        tenant_wide.organization_id = 0;
        let error = create_command(tenant_wide, "account-uuid".to_owned(), base_request())
            .expect_err("tenant-wide admin subjects cannot create organization accounts");
        assert_eq!(StatusCode::BAD_REQUEST, error.into_response().status());

        let mut mismatched = base_request();
        mismatched.organization_id = Some("3".to_owned());
        let error = create_command(subject.clone(), "account-uuid".to_owned(), mismatched)
            .expect_err("an explicit foreign organizationId must be rejected");
        assert_eq!(StatusCode::BAD_REQUEST, error.into_response().status());

        let mut accepted_request = base_request();
        accepted_request.organization_id = Some("2".to_owned());
        let command = create_command(subject.clone(), "account-uuid".to_owned(), accepted_request)
            .expect("organization-scoped accounts are always non-billing");
        assert_eq!(2, command.subject.organization_id);
        assert_eq!(Some(false), command.billing_enabled);

        let mut billing_request = base_request();
        billing_request.billing_enabled = Some(true);
        let error = create_command(subject, "account-uuid".to_owned(), billing_request)
            .expect_err("organization-scoped accounts cannot enable Token Bank billing");
        assert_eq!(StatusCode::BAD_REQUEST, error.into_response().status());
        assert_eq!(
            Some(true),
            resolve_account_billing_enabled(0, Some(true)).unwrap()
        );
        assert_eq!(
            Some(false),
            resolve_account_billing_enabled(0, Some(false)).unwrap()
        );
        assert_eq!(
            Some(false),
            resolve_account_billing_enabled(4, Some(false)).unwrap()
        );
        assert_eq!(
            Some(false),
            resolve_account_billing_enabled(4, None).unwrap()
        );
        assert!(resolve_account_billing_enabled(4, Some(true)).is_err());

        assert!(resolve_account_organization_id(1, 2, None).is_ok());
        assert!(validate_account_organization_scope(2, 2, Some("2".to_owned())).is_ok());
        assert!(validate_account_organization_scope(2, 2, Some("3".to_owned())).is_err());
        assert!(validate_account_organization_scope(2, 3, None).is_err());
    }

    #[test]
    fn account_protocol_configs_accepts_empty_and_valid_overrides() {
        assert!(account_protocol_configs(None).unwrap().is_empty());
        assert!(account_protocol_configs(Some(Vec::new()))
            .unwrap()
            .is_empty());
        let configs = account_protocol_configs(Some(vec![
            ProtocolConfigInput {
                protocol_code: "openai_chat_completions".to_owned(),
                base_url: "https://relay.example.com/v1".to_owned(),
            },
            ProtocolConfigInput {
                protocol_code: "anthropic_messages".to_owned(),
                base_url: "https://relay.example.com/anthropic".to_owned(),
            },
        ]))
        .unwrap();
        assert_eq!(2, configs.len());
        assert_eq!(
            LlmProtocolCode::OpenaiChatCompletions,
            configs[0].protocol_code
        );
        assert_eq!(LlmProtocolCode::AnthropicMessages, configs[1].protocol_code);
    }

    #[test]
    fn account_protocol_configs_rejects_unsupported_duplicate_and_oversized() {
        let unsupported = account_protocol_configs(Some(vec![ProtocolConfigInput {
            protocol_code: "azure_openai".to_owned(),
            base_url: "https://azure.example.com".to_owned(),
        }]))
        .unwrap_err();
        assert_eq!(
            StatusCode::BAD_REQUEST,
            unsupported.into_response().status()
        );

        let duplicate = account_protocol_configs(Some(vec![
            ProtocolConfigInput {
                protocol_code: "openai_responses".to_owned(),
                base_url: "https://a.example.com".to_owned(),
            },
            ProtocolConfigInput {
                protocol_code: "openai_responses".to_owned(),
                base_url: "https://b.example.com".to_owned(),
            },
        ]))
        .unwrap_err();
        assert_eq!(StatusCode::BAD_REQUEST, duplicate.into_response().status());

        let oversized = account_protocol_configs(Some(
            (0..=MAX_PROTOCOLS)
                .map(|index| ProtocolConfigInput {
                    protocol_code: match index % 3 {
                        0 => "openai_chat_completions".to_owned(),
                        1 => "openai_responses".to_owned(),
                        _ => "anthropic_messages".to_owned(),
                    },
                    base_url: format!("https://{index}.example.com"),
                })
                .collect(),
        ))
        .unwrap_err();
        assert_eq!(StatusCode::BAD_REQUEST, oversized.into_response().status());
    }

    #[test]
    fn create_command_validates_default_base_url_https() {
        let subject = sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject {
            tenant_id: 1,
            organization_id: 2,
            operator_id: 3,
            operator_type: 1,
        };
        let http_rejected = create_command(
            subject.clone(),
            "account-uuid".to_owned(),
            AccountCreateRequest {
                supplier_id: "11".to_owned(),
                organization_id: None,
                preferred_endpoint_id: None,
                default_base_url: Some("http://relay.example.com/v1".to_owned()),
                protocols: None,
                account_code: None,
                account_name: "HTTP relay".to_owned(),
                account_type: None,
                auth_method_code: "api-key".to_owned(),
                external_account_id: None,
                environment: Some(1),
                region_code: None,
                quota_limit: None,
                upstream_balance_currency: None,
                contract_cost_multiplier: None,
                rpm_limit: None,
                timeout_ms: None,
                status: None,

                billing_mode: None,
                billing_enabled: None,
                mock_enabled: None,
                model_blacklist: None,
                model_whitelist: None,
                api_key: None,
                memberships: None,
            },
        )
        .unwrap_err();
        assert_eq!(
            StatusCode::BAD_REQUEST,
            http_rejected.into_response().status()
        );

        let accepted = create_command(
            subject,
            "account-uuid".to_owned(),
            AccountCreateRequest {
                supplier_id: "11".to_owned(),
                organization_id: None,
                preferred_endpoint_id: None,
                default_base_url: Some("https://relay.example.com/v1".to_owned()),
                protocols: Some(vec![ProtocolConfigInput {
                    protocol_code: "openai_chat_completions".to_owned(),
                    base_url: "https://relay.example.com/chat".to_owned(),
                }]),
                account_code: None,
                account_name: "Relay account".to_owned(),
                account_type: None,
                auth_method_code: "api-key".to_owned(),
                external_account_id: None,
                environment: Some(1),
                region_code: None,
                quota_limit: None,
                upstream_balance_currency: None,
                contract_cost_multiplier: None,
                rpm_limit: None,
                timeout_ms: None,
                status: None,
                billing_mode: None,
                billing_enabled: None,
                mock_enabled: None,
                model_blacklist: None,
                model_whitelist: None,
                api_key: None,
                memberships: None,
            },
        )
        .expect("create command with account base url config");
        assert_eq!(
            Some("https://relay.example.com/v1".to_owned()),
            accepted.default_base_url
        );
        assert_eq!(1, accepted.protocols.len());
        assert_eq!(
            "https://relay.example.com/chat",
            accepted.protocols[0].base_url
        );
    }

    #[test]
    fn create_memberships_accepts_multiple_groups_and_rejects_invalid_inputs() {
        let memberships = create_memberships(Some(vec![
            AccountMembershipInput {
                group_id: "41".to_owned(),
                enabled: None,
                priority: None,
                routing_weight: None,
                supported_models: None,
            },
            AccountMembershipInput {
                group_id: "42".to_owned(),
                enabled: Some(false),
                priority: Some(5),
                routing_weight: Some(250),
                supported_models: None,
            },
        ]))
        .expect("two memberships");
        assert_eq!(2, memberships.len());
        assert_eq!(
            (41, 100, 100, true),
            (
                memberships[0].group_id,
                memberships[0].priority,
                memberships[0].routing_weight,
                memberships[0].enabled,
            )
        );
        assert_eq!(
            (42, 5, 250, false),
            (
                memberships[1].group_id,
                memberships[1].priority,
                memberships[1].routing_weight,
                memberships[1].enabled,
            )
        );

        let duplicate = create_memberships(Some(vec![
            AccountMembershipInput {
                group_id: "41".to_owned(),
                enabled: None,
                priority: None,
                routing_weight: None,
                supported_models: None,
            },
            AccountMembershipInput {
                group_id: "41".to_owned(),
                enabled: None,
                priority: None,
                routing_weight: None,
                supported_models: None,
            },
        ]))
        .unwrap_err();
        assert_eq!(StatusCode::BAD_REQUEST, duplicate.into_response().status());

        let invalid_id = create_memberships(Some(vec![AccountMembershipInput {
            group_id: "0".to_owned(),
            enabled: None,
            priority: None,
            routing_weight: None,
            supported_models: None,
        }]))
        .unwrap_err();
        assert_eq!(StatusCode::BAD_REQUEST, invalid_id.into_response().status());

        let too_many = create_memberships(Some(
            (0..=100)
                .map(|index| AccountMembershipInput {
                    group_id: (index + 1).to_string(),
                    enabled: None,
                    priority: None,
                    routing_weight: None,
                    supported_models: None,
                })
                .collect(),
        ))
        .unwrap_err();
        assert_eq!(StatusCode::BAD_REQUEST, too_many.into_response().status());
    }
}
