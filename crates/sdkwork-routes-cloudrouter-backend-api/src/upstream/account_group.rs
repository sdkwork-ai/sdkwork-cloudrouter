use axum::extract::rejection::{JsonRejection, QueryRejection};
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use sdkwork_cloudrouter_router_service::api::admin_sql_subject::RequiredAdminSqlScopedSubject;
use sdkwork_cloudrouter_router_service::ports::{
    AdminGroupResourcePriceInput, AdminGroupResourcePriceItem, AdminUpstreamAccountGroupItem,
    AdminUpstreamAccountGroupMemberInput, AdminUpstreamAccountGroupMemberItem,
    AdminUpstreamResourceInput, SaveAdminUpstreamAccountGroupCommand,
};
use sdkwork_utils_rust::SdkWorkResultCode;
use serde::{Deserialize, Serialize};

use super::shared::{
    success_response,
    bounded_list_response, collection_item_response, decode_json, decode_query, domain_error,
    idempotency_uuid, item_response, list_query, list_response, no_content_response, not_found,
    optional_text, parse_id, parse_if_match, positive_decimal, problem, problem_keyed,
    requested_at, required_text, subject, ListQuery, RequestResult, UpstreamState,
    MAX_NESTED_ITEMS,
};
use super::supplier::ResourceResponse;
use super::{model_list, ModelListEntryInput, ModelListEntryResponse};

const MAX_CODE_LENGTH: usize = 128;
const MAX_NAME_LENGTH: usize = 200;
const MAX_DESCRIPTION_LENGTH: usize = 4_000;
const MAX_VENDOR_CODE_LENGTH: usize = 64;
/// Upper bound on the declared vendor set of one account group.
const MAX_SUPPORTED_VENDORS: usize = 50;
const SUPPORTED_MODALITIES: [&str; 5] = ["text", "audio", "image", "video", "music"];
const SUPPORTED_GROUP_TYPES: [&str; 7] =
    ["mixed", "llm", "image", "video", "audio", "music", "other"];
/// 新建分组的默认类型：LLM（文本）分组。
const DEFAULT_GROUP_TYPE: &str = "llm";
/// 分组类型 `mixed`：不限模态，按目录全部模型列举。
const MIXED_GROUP_TYPE: &str = "mixed";
const SUPPORTED_TAGS: [&str; 10] = [
    "stable",
    "hot",
    "recommended",
    "promotion",
    "new",
    "premium",
    "high_value",
    "official",
    "beta",
    "limited",
];
/// 一个分组可携带的标签上限。取值与标签字典容量一致：分组可以打满全部
/// 运营标签（多标签是常态），同时仍受字典约束、不会写入任意字符串。
const MAX_GROUP_TAGS: usize = SUPPORTED_TAGS.len();
const ACCOUNT_GROUP_CREATE_IDEMPOTENCY_SCOPE: i64 = 1_000_003;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountGroupCreateRequest {
    group_code: Option<String>,
    group_name: String,
    description: Option<String>,
    group_type: Option<String>,
    routing_strategy: Option<String>,
    fallback_mode: Option<String>,
    priority: Option<i32>,
    supported_vendors: Option<Vec<String>>,
    sale_multiplier: Option<String>,
    environment: Option<i32>,
    supported_models: Option<Vec<ModelListEntryInput>>,
    modalities: Option<Vec<String>>,
    tags: Option<Vec<String>>,
    model_blacklist: Option<Vec<ModelListEntryInput>>,
    model_whitelist: Option<Vec<ModelListEntryInput>>,
    status: Option<i32>,
    billing_policy: Option<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AccountGroupUpdateRequest {
    group_name: Option<String>,
    description: Option<String>,
    group_type: Option<String>,
    routing_strategy: Option<String>,
    fallback_mode: Option<String>,
    priority: Option<i32>,
    supported_vendors: Option<Vec<String>>,
    sale_multiplier: Option<String>,
    environment: Option<i32>,
    supported_models: Option<Vec<ModelListEntryInput>>,
    modalities: Option<Vec<String>>,
    tags: Option<Vec<String>>,
    model_blacklist: Option<Vec<ModelListEntryInput>>,
    model_whitelist: Option<Vec<ModelListEntryInput>>,
    is_default: Option<bool>,
    status: Option<i32>,
    billing_policy: Option<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct MemberReplaceRequest {
    items: Vec<MemberRequestItem>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct MemberRequestItem {
    account_id: String,
    priority: Option<i32>,
    routing_weight: Option<i32>,
    enabled: Option<bool>,
    status: Option<i32>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct PriceReplaceRequest {
    items: Vec<PriceRequestItem>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct PriceRequestItem {
    id: Option<String>,
    resource_type: Option<String>,
    catalog_key: Option<String>,
    operation_code: Option<String>,
    meter_code: Option<String>,
    region_code: Option<String>,
    provider_code: Option<String>,
    price_mode: Option<String>,
    multiplier: Option<String>,
    markup_amount: Option<String>,
    unit_price_override: Option<String>,
    currency_code: Option<String>,
    effective_from: Option<String>,
    effective_to: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ResourceReplaceRequest {
    items: Vec<ResourceRequestItem>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ResourceRequestItem {
    resource_code: Option<String>,
    resource_group_code: Option<String>,
    grant_type: Option<String>,
    priority: Option<i32>,
    status: Option<i32>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct PriceResponse {
    id: String,
    uuid: String,
    account_group_id: String,
    account_group_code_snapshot: String,
    resource_type: String,
    catalog_key: String,
    operation_code: String,
    meter_code: String,
    region_code: String,
    provider_code: String,
    price_mode: String,
    multiplier: String,
    markup_amount: String,
    unit_price_override: Option<String>,
    currency_code: String,
    effective_from: String,
    effective_to: Option<String>,
    status: i32,
}

impl From<AdminGroupResourcePriceItem> for PriceResponse {
    fn from(item: AdminGroupResourcePriceItem) -> Self {
        Self {
            id: item.id.to_string(),
            uuid: item.uuid,
            account_group_id: item.account_group_id.to_string(),
            account_group_code_snapshot: item.account_group_code_snapshot,
            resource_type: item.resource_type,
            catalog_key: item.catalog_key,
            operation_code: item.operation_code,
            meter_code: item.meter_code,
            region_code: item.region_code,
            provider_code: item.provider_code,
            price_mode: item.price_mode,
            multiplier: item.multiplier,
            markup_amount: item.markup_amount,
            unit_price_override: item.unit_price_override,
            currency_code: item.currency_code,
            effective_from: item.effective_from,
            effective_to: item.effective_to,
            status: item.status,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AccountGroupResponse {
    id: String,
    uuid: String,
    group_code: String,
    group_name: String,
    group_name_i18n: Option<String>,
    description: Option<String>,
    group_type: String,
    routing_strategy: String,
    fallback_mode: String,
    priority: i32,
    supported_vendors: Vec<String>,
    sale_multiplier: String,
    environment: Option<i32>,
    supported_models: Vec<ModelListEntryResponse>,
    modalities: Vec<String>,
    tags: Vec<String>,
    model_blacklist: Vec<ModelListEntryResponse>,
    model_whitelist: Vec<ModelListEntryResponse>,
    billing_policy: Option<serde_json::Value>,
    /// Accounts currently bound to this group, so a group list renders counts
    /// without one member request per group.
    member_count: i64,
    is_default: bool,
    status: i32,
    version: String,
    updated_at: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct MemberResponse {
    id: String,
    account_id: String,
    account_code: String,
    account_name: String,
    priority: i32,
    routing_weight: i32,
    enabled: bool,
    status: i32,
}

pub(super) fn routes() -> Router<UpstreamState> {
    Router::new()
        .route(
            "/backend/v3/api/ai/upstream_account_groups/initialization_preview",
            post(preview_initialization),
        )
        .route(
            "/backend/v3/api/ai/upstream_account_groups",
            get(list_groups).post(create_group),
        )
        .route(
            "/backend/v3/api/ai/upstream_account_groups/{accountGroupId}",
            get(get_group).patch(update_group).delete(delete_group),
        )
        .route(
            "/backend/v3/api/ai/upstream_account_groups/{accountGroupId}/members",
            get(list_members).put(replace_members),
        )
        .route(
            "/backend/v3/api/ai/upstream_account_groups/{accountGroupId}/resources",
            get(list_resources).put(replace_resources),
        )
        .route(
            "/backend/v3/api/ai/upstream_account_groups/{accountGroupId}/prices",
            get(list_prices).put(replace_prices),
        )
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct InitializationPreviewRequest {
    vendor_codes: Vec<String>,
    existing_models: Option<Vec<ModelListEntryInput>>,
    /// 分组类型；缺省按 `llm` 处理，与新建分组的默认类型一致。
    group_type: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct InitializationPreviewResponse {
    vendors: Vec<String>,
    models: Vec<ModelListEntryResponse>,
}

/// 目录「模态」词表 → 该模态下的模型（`capabilities` / `modalityCode`）。
///
/// 分组类型是 `ai_upstream_account_group.group_type` 的词表（`llm` / `image`
/// / `video` / `audio` / `music` / `mixed`），目录资源用的是模态词表，其中
/// LLM 流量记作 `text`。两套词表必须在同一处换算，否则「LLM 分组只列 LLM
/// 模型」会在 `llm` vs `text` 上失配。
fn group_type_modalities(group_type: &str) -> Option<&'static [&'static str]> {
    match group_type.trim().to_ascii_lowercase().as_str() {
        MIXED_GROUP_TYPE => None,
        // LLM 分组覆盖文本推理与文本类检索能力。
        "llm" => Some(&["text", "llm", "chat", "embedding", "rerank"]),
        "image" => Some(&["image", "image_generation"]),
        "video" => Some(&["video", "video_generation", "avatar", "motion_control"]),
        "audio" => Some(&["audio", "audio_generation", "speech", "tts", "asr"]),
        "music" => Some(&["music", "music_generation"]),
        // 其余类型（含 `other`）不做模态收窄：未知词表不应把模型列表清空。
        _ => None,
    }
}

/// 该目录模型是否属于分组类型声明的模态。
///
/// 判定优先级：`modalityCode` 精确命中 → `capabilities` 任一命中 → 二者皆空
/// 时按「无法判定」处理，**保留**该模型。模态是收窄条件而不是准入条件：
/// 目录缺元数据时把模型藏掉，会让运营在表单里看不到本该有的模型，比多列
/// 一个更糟。
fn model_matches_group_type(
    modality_code: Option<&str>,
    capabilities: &[String],
    group_type: &str,
) -> bool {
    let Some(allowed) = group_type_modalities(group_type) else {
        return true;
    };
    let modality_hit = modality_code
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .is_some_and(|value| {
            allowed
                .iter()
                .any(|allowed| allowed.eq_ignore_ascii_case(value))
        });
    if modality_hit {
        return true;
    }
    let capability_hit = capabilities.iter().any(|capability| {
        let capability = capability.trim();
        allowed
            .iter()
            .any(|allowed| allowed.eq_ignore_ascii_case(capability))
            // 目录里同一模态有多种写法（`image_generation` / `image`），
            // 按前缀归一后再比较一次。
            || allowed
                .iter()
                .any(|allowed| {
                    capability
                        .to_ascii_lowercase()
                        .starts_with(&format!("{}_", allowed.to_ascii_lowercase()))
                })
    });
    if capability_hit {
        return true;
    }
    modality_code
        .map(str::trim)
        .unwrap_or_default()
        .is_empty()
        && capabilities.iter().all(|value| value.trim().is_empty())
}

/// Preview the support range a Vendor selection initializes.
///
/// Read-only by construction: it reports what the catalog publishes for the
/// chosen vendors so the console can prefill the form, and never persists
/// anything. The console keeps the operator's edits (models they removed stay
/// removed) by passing them back in `existingModels`, which is merged in rather
/// than overwritten.
///
/// The `groupType` narrows the candidate models to the modality the group
/// declares (`llm` lists only text models, `mixed` lists everything), so the
/// whitelist editor never offers a model the group could not plausibly serve.
async fn preview_initialization(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    payload: Result<Json<InitializationPreviewRequest>, JsonRejection>,
) -> Response {
    let payload = match decode_json(payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let vendors = match supported_vendors(Some(payload.vendor_codes)) {
        Ok(value) => value,
        Err(problem) => return problem.into_response(),
    };
    if vendors.is_empty() {
        return problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.accountGroup.supportedVendors.required",
            serde_json::Value::Null,
            "vendorCodes must name at least one vendor",
        )
        .into_response();
    }
    let group_type = match payload.group_type {
        Some(value) => match group_type(value) {
            Ok(value) => value,
            Err(problem) => return problem.into_response(),
        },
        None => DEFAULT_GROUP_TYPE.to_owned(),
    };
    let Some(store) = &state.resource_store else {
        return problem_keyed(
            SdkWorkResultCode::UnprocessableEntity,
            "business.admin.upstream.resourceCatalog.unavailable",
            serde_json::Value::Null,
            "resource catalog is not available for this deployment",
        )
        .into_response();
    };

    let mut merged = seeded_from_existing(payload.existing_models, &vendors);

    let catalog_subject = super::resource_catalog::resource_subject(scoped);
    for vendor in &vendors {
        let page = match store
            .list_ai_resources(sdkwork_models_contract_service::ListAdminAiResourcesQuery {
                subject: catalog_subject.clone(),
                q: None,
                resource_type: Some("model".to_owned()),
                status: Some("active".to_owned()),
                access_channel_kind: None,
                vendor_code: Some(vendor.clone()),
                agent_provider_id: None,
                require_valid_access_channel_metadata: false,
                limit: Some(super::resource_catalog::CATALOG_LIMIT),
                offset: None,
            })
            .await
        {
            Ok(page) => page,
            Err(error) => return domain_error(error),
        };
        let mut catalog_models = page
            .items
            .into_iter()
            .filter(|item| {
                item.vendor_code
                    .as_deref()
                    .is_some_and(|code| code.eq_ignore_ascii_case(vendor))
            })
            .filter(|item| {
                model_matches_group_type(
                    item.modality_code.as_deref(),
                    &item.capabilities,
                    &group_type,
                )
            })
            .filter_map(|item| {
                item.model
                    .map(|model| model.trim().to_owned())
                    .filter(|model| !model.is_empty())
                    .or_else(|| {
                        item.catalog_key
                            .map(|key| key.trim().to_owned())
                            .filter(|key| !key.is_empty())
                    })
            })
            .collect::<Vec<_>>();
        catalog_models.sort();
        catalog_models.dedup();

        match merged.iter_mut().find(|(code, _)| code == vendor) {
            Some((_, models)) => {
                for model in catalog_models {
                    if !models
                        .iter()
                        .any(|existing| existing.eq_ignore_ascii_case(&model))
                    {
                        models.push(model);
                    }
                }
            }
            None => merged.push((vendor.clone(), catalog_models)),
        }
    }

    let models = merged
        .into_iter()
        .map(|(vendor_code, models)| ModelListEntryResponse {
            vendor_code,
            models,
        })
        .collect();
    success_response(
        StatusCode::OK,
        InitializationPreviewResponse { vendors, models },
    )
}

async fn list_groups(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    query: Result<Query<ListQuery>, QueryRejection>,
) -> Response {
    let query = match decode_query(query).and_then(|query| list_query(subject(scoped), query)) {
        Ok(query) => query,
        Err(response) => return response.into_response(),
    };
    match state.store.list_account_groups(query).await {
        Ok(page) => list_response(
            sdkwork_cloudrouter_router_service::ports::AdminUpstreamPage {
                items: page
                    .items
                    .into_iter()
                    .map(AccountGroupResponse::from)
                    .collect(),
                page: page.page,
                page_size: page.page_size,
                total: page.total,
            },
        ),
        Err(error) => domain_error(error),
    }
}

async fn get_group(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .get_account_group(subject(scoped), group_id)
        .await
    {
        Ok(Some(item)) => item_response(StatusCode::OK, AccountGroupResponse::from(item)),
        Ok(None) => not_found("upstream account group"),
        Err(error) => domain_error(error),
    }
}

async fn create_group(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    headers: HeaderMap,
    payload: Result<Json<AccountGroupCreateRequest>, JsonRejection>,
) -> Response {
    let scoped = subject(scoped);
    let uuid = match idempotency_uuid(&headers, &scoped, ACCOUNT_GROUP_CREATE_IDEMPOTENCY_SCOPE) {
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
    match state.store.save_account_group(command).await {
        Ok(item) => item_response(StatusCode::CREATED, AccountGroupResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

async fn update_group(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<AccountGroupUpdateRequest>, JsonRejection>,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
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
    let existing = match state
        .store
        .get_account_group(scoped.clone(), group_id)
        .await
    {
        Ok(Some(item)) => item,
        Ok(None) => return not_found("upstream account group"),
        Err(error) => return domain_error(error),
    };
    let command = match update_command(scoped, existing, expected_version, payload) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state.store.save_account_group(command).await {
        Ok(item) => item_response(StatusCode::OK, AccountGroupResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

async fn delete_group(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
    headers: HeaderMap,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .delete_account_group(subject(scoped), group_id, expected_version, requested_at())
        .await
    {
        Ok(true) => no_content_response(),
        Ok(false) => not_found("upstream account group"),
        Err(error) => domain_error(error),
    }
}

async fn list_members(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .list_account_group_members(subject(scoped), group_id)
        .await
    {
        Ok(items) => bounded_list_response(items.into_iter().map(MemberResponse::from).collect()),
        Err(error) => domain_error(error),
    }
}

async fn replace_members(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<MemberReplaceRequest>, JsonRejection>,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let items = match decode_json(payload).and_then(member_inputs) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .replace_account_group_members(
            subject(scoped),
            group_id,
            expected_version,
            items,
            requested_at(),
        )
        .await
    {
        Ok(items) => collection_item_response(
            group_id,
            items.into_iter().map(MemberResponse::from).collect(),
        ),
        Err(error) => domain_error(error),
    }
}

async fn list_resources(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .list_account_group_resources(subject(scoped), group_id)
        .await
    {
        Ok(items) => bounded_list_response(items.into_iter().map(ResourceResponse::from).collect()),
        Err(error) => domain_error(error),
    }
}

async fn replace_resources(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<ResourceReplaceRequest>, JsonRejection>,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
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
        .replace_account_group_resources(
            subject(scoped),
            group_id,
            expected_version,
            items,
            requested_at(),
        )
        .await
    {
        Ok(items) => collection_item_response(
            group_id,
            items.into_iter().map(ResourceResponse::from).collect(),
        ),
        Err(error) => domain_error(error),
    }
}

async fn list_prices(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .list_account_group_resource_prices(subject(scoped), group_id)
        .await
    {
        Ok(items) => bounded_list_response(
            items.into_iter().map(PriceResponse::from).collect(),
        ),
        Err(error) => domain_error(error),
    }
}

async fn replace_prices(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(group_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<PriceReplaceRequest>, JsonRejection>,
) -> Response {
    let group_id = match parse_id(group_id, "accountGroupId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let items = match decode_json(payload).and_then(price_inputs) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .replace_account_group_resource_prices(subject(scoped), group_id, expected_version, items)
        .await
    {
        Ok(items) => collection_item_response(
            group_id,
            items.into_iter().map(PriceResponse::from).collect(),
        ),
        Err(error) => domain_error(error),
    }
}

fn price_inputs(request: PriceReplaceRequest) -> RequestResult<Vec<AdminGroupResourcePriceInput>> {
    request
        .items
        .into_iter()
        .map(|item| {
            let id = match item
                .id
                .as_deref()
                .map(str::trim)
                .filter(|value| !value.is_empty())
            {
                Some(raw) => {
                    let parsed = raw.parse::<i64>().map_err(|_| {
                        problem(
                            SdkWorkResultCode::InvalidParameter,
                            format!("price id `{raw}` is not a numeric identifier"),
                        )
                    })?;
                    Some(parsed)
                }
                None => None,
            };
            Ok(AdminGroupResourcePriceInput {
                id,
                resource_type: required_text(
                    item.resource_type.unwrap_or_default(),
                    "resourceType",
                    32,
                )?,
                catalog_key: required_text(
                    item.catalog_key.unwrap_or_default(),
                    "catalogKey",
                    256,
                )?,
                operation_code: required_text(
                    item.operation_code.unwrap_or_default(),
                    "operationCode",
                    160,
                )?,
                meter_code: required_text(item.meter_code.unwrap_or_default(), "meterCode", 96)?,
                region_code: required_text(item.region_code.unwrap_or_default(), "regionCode", 64)?,
                provider_code: item.provider_code.unwrap_or_default().trim().to_owned(),
                price_mode: required_text(item.price_mode.unwrap_or_default(), "priceMode", 24)?,
                multiplier: item.multiplier.unwrap_or_default().trim().to_owned(),
                markup_amount: item.markup_amount.unwrap_or_default().trim().to_owned(),
                unit_price_override: item
                    .unit_price_override
                    .map(|value| value.trim().to_owned())
                    .filter(|value| !value.is_empty()),
                currency_code: required_text(
                    item.currency_code.unwrap_or_default(),
                    "currencyCode",
                    3,
                )?,
                effective_from: required_text(
                    item.effective_from.unwrap_or_default(),
                    "effectiveFrom",
                    64,
                )?,
                effective_to: item
                    .effective_to
                    .map(|value| value.trim().to_owned())
                    .filter(|value| !value.is_empty()),
            })
        })
        .collect()
}

/// 自动生成唯一分组代码：group-<16位随机hex>。
/// 数据库唯一索引（tenant+org+group_code）兜底保证唯一性。

/// Seeds the preview's model lists from the entries the operator already has.
///
/// Two rules, both deliberately narrow:
///
/// * models the operator removed stay removed — the catalog only adds what they
///   have not seen yet, so re-opening the form never resurrects a deleted model;
/// * entries for a vendor no longer selected are dropped. Keeping them would
///   make deselecting a vendor do nothing, and the preview would describe a set
///   wider than the one the operator just chose.
fn seeded_from_existing(
    existing: Option<Vec<ModelListEntryInput>>,
    selected_vendors: &[String],
) -> Vec<(String, Vec<String>)> {
    existing
        .unwrap_or_default()
        .into_iter()
        .filter(|entry| !entry.vendor_code.trim().is_empty())
        .map(|entry| {
            (
                entry.vendor_code.trim().to_ascii_lowercase(),
                entry
                    .models
                    .iter()
                    .map(|model| model.trim().to_owned())
                    .filter(|model| !model.is_empty())
                    .collect(),
            )
        })
        .filter(|(vendor_code, _)| selected_vendors.contains(vendor_code))
        .collect()
}
/// 校验并原样保存峰谷计费策略（存于分组 metadata.billingPolicy）。
///
/// 只做边界校验：模式、正倍率、窗口数量/星期/时间格式、节假日日期格式。
/// 具体计价由运行时读取该 JSON，管理端与计费测试共用同一份结构。
fn normalize_billing_policy(
    value: Option<serde_json::Value>,
) -> RequestResult<Option<serde_json::Value>> {
    let Some(value) = value else {
        return Ok(None);
    };
    if value.is_null() {
        return Ok(None);
    }
    let Some(object) = value.as_object() else {
        return Err(problem(
            SdkWorkResultCode::InvalidParameter,
            "billingPolicy must be an object".to_owned(),
        ));
    };
    let mode = object
        .get("mode")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("time_window");
    if !matches!(mode, "uniform_peak" | "time_window") {
        return Err(problem(
            SdkWorkResultCode::InvalidParameter,
            "billingPolicy.mode must be uniform_peak or time_window".to_owned(),
        ));
    }
    for (key, fallback) in [("peakMultiplier", "1"), ("offPeakMultiplier", "0.5")] {
        let raw = object
            .get(key)
            .and_then(serde_json::Value::as_str)
            .unwrap_or(fallback);
        positive_decimal(raw.to_owned(), key)?;
    }
    if let Some(time_zone) = object.get("timeZone").and_then(serde_json::Value::as_str) {
        let time_zone = time_zone.trim();
        if time_zone.is_empty() || time_zone.len() > 64 {
            return Err(problem(
                SdkWorkResultCode::InvalidParameter,
                "billingPolicy.timeZone must be a non-empty IANA time zone".to_owned(),
            ));
        }
    }
    if let Some(windows) = object.get("peakWindows") {
        let Some(windows) = windows.as_array() else {
            return Err(problem(
                SdkWorkResultCode::InvalidParameter,
                "billingPolicy.peakWindows must be an array".to_owned(),
            ));
        };
        if windows.len() > 16 {
            return Err(problem(
                SdkWorkResultCode::InvalidParameter,
                "billingPolicy.peakWindows must contain at most 16 windows".to_owned(),
            ));
        }
        for window in windows {
            let Some(window) = window.as_object() else {
                return Err(problem(
                    SdkWorkResultCode::InvalidParameter,
                    "billingPolicy.peakWindows entries must be objects".to_owned(),
                ));
            };
            let Some(days) = window.get("daysOfWeek").and_then(serde_json::Value::as_array)
            else {
                return Err(problem(
                    SdkWorkResultCode::InvalidParameter,
                    "billingPolicy.peakWindows[].daysOfWeek must be an array".to_owned(),
                ));
            };
            if days.is_empty() || days.len() > 7 {
                return Err(problem(
                    SdkWorkResultCode::InvalidParameter,
                    "billingPolicy.peakWindows[].daysOfWeek must contain 1-7 days".to_owned(),
                ));
            }
            for day in days {
                let Some(day) = day.as_u64() else {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        "billingPolicy.peakWindows[].daysOfWeek must contain ISO weekdays".to_owned(),
                    ));
                };
                if !(1..=7).contains(&day) {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        "billingPolicy.peakWindows[].daysOfWeek must contain ISO weekdays".to_owned(),
                    ));
                }
            }
            for key in ["startTime", "endTime"] {
                let Some(clock) = window.get(key).and_then(serde_json::Value::as_str) else {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        format!("billingPolicy.peakWindows[].{key} must use HH:mm:ss"),
                    ));
                };
                if !valid_clock(clock) {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        format!("billingPolicy.peakWindows[].{key} must use HH:mm:ss"),
                    ));
                }
            }
            if let Some(offset) = window.get("endDayOffset") {
                let Some(offset) = offset.as_u64() else {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        "billingPolicy.peakWindows[].endDayOffset must be 0 or 1".to_owned(),
                    ));
                };
                if offset > 1 {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        "billingPolicy.peakWindows[].endDayOffset must be 0 or 1".to_owned(),
                    ));
                }
            }
            if let Some(holiday_only) = window.get("holidayOnly") {
                if !holiday_only.is_boolean() {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        "billingPolicy.peakWindows[].holidayOnly must be a boolean".to_owned(),
                    ));
                }
            }
            if let Some(code) = window.get("windowCode") {
                let Some(code) = code.as_str() else {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        "billingPolicy.peakWindows[].windowCode must be a string".to_owned(),
                    ));
                };
                if code.trim().is_empty() || code.len() > 64 {
                    return Err(problem(
                        SdkWorkResultCode::InvalidParameter,
                        "billingPolicy.peakWindows[].windowCode must be 1-64 characters".to_owned(),
                    ));
                }
            }
        }
    }
    if let Some(holidays) = object.get("holidayDates") {
        let Some(holidays) = holidays.as_array() else {
            return Err(problem(
                SdkWorkResultCode::InvalidParameter,
                "billingPolicy.holidayDates must be an array".to_owned(),
            ));
        };
        if holidays.len() > 366 {
            return Err(problem(
                SdkWorkResultCode::InvalidParameter,
                "billingPolicy.holidayDates must contain at most 366 dates".to_owned(),
            ));
        }
        for date in holidays {
            let Some(date) = date.as_str() else {
                return Err(problem(
                    SdkWorkResultCode::InvalidParameter,
                    "billingPolicy.holidayDates must contain YYYY-MM-DD strings".to_owned(),
                ));
            };
            if !valid_date(date) {
                return Err(problem(
                    SdkWorkResultCode::InvalidParameter,
                    "billingPolicy.holidayDates must contain YYYY-MM-DD strings".to_owned(),
                ));
            }
        }
    }
    Ok(Some(value))
}

fn valid_clock(value: &str) -> bool {
    let bytes = value.as_bytes();
    value.len() == 8
        && bytes[2] == b':'
        && bytes[5] == b':'
        && value[0..2].parse::<u32>().map_or(false, |hour| hour < 24)
        && value[3..5].parse::<u32>().map_or(false, |minute| minute < 60)
        && value[6..8].parse::<u32>().map_or(false, |second| second < 60)
}

fn valid_date(value: &str) -> bool {
    let bytes = value.as_bytes();
    value.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && value[0..4].parse::<u32>().is_ok()
        && value[5..7].parse::<u32>().map_or(false, |month| (1..=12).contains(&month))
        && value[8..10].parse::<u32>().map_or(false, |day| (1..=31).contains(&day))
}

fn generate_group_code() -> RequestResult<String> {
    let mut bytes = [0u8; 8];
    getrandom::fill(&mut bytes).map_err(|error| {
        problem(
            SdkWorkResultCode::InternalError,
            format!("failed to generate group code: {error}"),
        )
    })?;
    Ok(format!("group-{:016x}", u64::from_be_bytes(bytes)))
}

fn create_command(
    subject: sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
    uuid: String,
    request: AccountGroupCreateRequest,
) -> RequestResult<SaveAdminUpstreamAccountGroupCommand> {
    Ok(SaveAdminUpstreamAccountGroupCommand {
        subject,
        account_group_id: None,
        expected_version: None,
        uuid,
        group_code: match request.group_code {
            Some(value) => required_text(value, "groupCode", MAX_CODE_LENGTH)?,
            None => generate_group_code()?,
        },
        group_name: required_text(request.group_name, "groupName", MAX_NAME_LENGTH)?,
        description: optional_text(request.description, "description", MAX_DESCRIPTION_LENGTH)?,
        // 新建分组默认按 LLM 分组创建：绝大多数分组是文本模型池，运营要
        // 「混合」必须显式选择。显式传入的 groupType 仍然优先。
        group_type: group_type(
            request
                .group_type
                .unwrap_or_else(|| DEFAULT_GROUP_TYPE.to_owned()),
        )?,
        routing_strategy: routing_strategy(
            request
                .routing_strategy
                .unwrap_or_else(|| "least_cost".to_owned()),
        )?,
        fallback_mode: fallback_mode(
            request
                .fallback_mode
                .unwrap_or_else(|| "sequential".to_owned()),
        )?,
        priority: non_negative(request.priority.unwrap_or(100), "priority")?,
        sale_multiplier: positive_decimal(
            request.sale_multiplier.unwrap_or_else(|| "1".to_owned()),
            "saleMultiplier",
        )?,
        environment: request.environment,
        supported_vendors: supported_vendors(request.supported_vendors)?,
        supported_models: model_list("accountGroup", request.supported_models)?,
        modalities: modalities(request.modalities)?,
        tags: tags(request.tags)?,
        model_blacklist: model_list("accountGroup", request.model_blacklist)?,
        model_whitelist: model_list("accountGroup", request.model_whitelist)?,
        billing_policy: normalize_billing_policy(request.billing_policy)?,
        is_default: false,
        status: status(request.status.unwrap_or(1))?,
        requested_at: requested_at(),
    })
}

fn update_command(
    subject: sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
    existing: AdminUpstreamAccountGroupItem,
    expected_version: i64,
    request: AccountGroupUpdateRequest,
) -> RequestResult<SaveAdminUpstreamAccountGroupCommand> {
    Ok(SaveAdminUpstreamAccountGroupCommand {
        subject,
        account_group_id: Some(existing.id),
        expected_version: Some(expected_version),
        uuid: existing.uuid,
        group_code: existing.group_code,
        group_name: request
            .group_name
            .map(|value| required_text(value, "groupName", MAX_NAME_LENGTH))
            .transpose()?
            .unwrap_or(existing.group_name),
        description: match request.description {
            Some(value) => optional_text(Some(value), "description", MAX_DESCRIPTION_LENGTH)?,
            None => existing.description,
        },
        group_type: request
            .group_type
            .map(group_type)
            .transpose()?
            .unwrap_or(existing.group_type),
        routing_strategy: request
            .routing_strategy
            .map(routing_strategy)
            .transpose()?
            .unwrap_or(existing.routing_strategy),
        fallback_mode: request
            .fallback_mode
            .map(fallback_mode)
            .transpose()?
            .unwrap_or(existing.fallback_mode),
        priority: non_negative(request.priority.unwrap_or(existing.priority), "priority")?,
        sale_multiplier: request
            .sale_multiplier
            .map(|value| positive_decimal(value, "saleMultiplier"))
            .transpose()?
            .unwrap_or(existing.sale_multiplier),
        environment: request.environment.or(existing.environment),
        supported_vendors: match request.supported_vendors {
            Some(values) => supported_vendors(Some(values))?,
            None => existing.supported_vendors,
        },
        supported_models: match request.supported_models {
            Some(values) => model_list("accountGroup", Some(values))?,
            None => existing.supported_models,
        },
        modalities: match request.modalities {
            Some(values) => modalities(Some(values))?,
            None => existing.modalities,
        },
        tags: match request.tags {
            Some(values) => tags(Some(values))?,
            None => existing.tags,
        },
        model_blacklist: match request.model_blacklist {
            Some(values) => model_list("accountGroup", Some(values))?,
            None => existing.model_blacklist,
        },
        model_whitelist: match request.model_whitelist {
            Some(values) => model_list("accountGroup", Some(values))?,
            None => existing.model_whitelist,
        },
        billing_policy: match request.billing_policy {
            Some(value) => normalize_billing_policy(Some(value))?,
            None => existing.billing_policy,
        },
        is_default: match request.is_default {
            Some(true) => true,
            Some(false) => {
                return Err(problem_keyed(
                    SdkWorkResultCode::InvalidParameter,
                    "validation.admin.upstream.accountGroup.default.cannotUnset",
                    serde_json::Value::Null,
                    "isDefault cannot be set to false; set another group as default instead",
                ));
            }
            None => existing.is_default,
        },
        status: status(request.status.unwrap_or(existing.status))?,
        requested_at: requested_at(),
    })
}

fn member_inputs(
    request: MemberReplaceRequest,
) -> RequestResult<Vec<AdminUpstreamAccountGroupMemberInput>> {
    ensure_count(request.items.len(), "members")?;
    request
        .items
        .into_iter()
        .map(|item| {
            Ok(AdminUpstreamAccountGroupMemberInput {
                account_id: parse_id(item.account_id, "accountId")?,
                priority: non_negative(item.priority.unwrap_or(100), "priority")?,
                routing_weight: non_negative(item.routing_weight.unwrap_or(100), "routingWeight")?,
                enabled: item.enabled.unwrap_or(true),
                status: status(item.status.unwrap_or(1))?,
            })
        })
        .collect()
}

fn resource_inputs(
    request: ResourceReplaceRequest,
) -> RequestResult<Vec<AdminUpstreamResourceInput>> {
    ensure_count(request.items.len(), "resources")?;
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
                priority: non_negative(item.priority.unwrap_or(0), "priority")?,
                status: status(item.status.unwrap_or(1))?,
            })
        })
        .collect()
}

fn group_type(value: String) -> RequestResult<String> {
    let value = required_text(value, "groupType", 32)?;
    if !SUPPORTED_GROUP_TYPES
        .iter()
        .any(|group_type| *group_type == value)
    {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.accountGroup.groupType.enum",
            serde_json::json!({ "allowed": SUPPORTED_GROUP_TYPES }),
            format!(
                "groupType must be one of {}",
                SUPPORTED_GROUP_TYPES.join(", ")
            ),
        ));
    }
    Ok(value)
}

fn routing_strategy(value: String) -> RequestResult<String> {
    let value = required_text(value, "routingStrategy", 32)?;
    if !matches!(
        value.as_str(),
        "weighted" | "round_robin" | "least_latency" | "least_cost" | "quality_first" | "failover"
    ) {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.accountGroup.routingStrategy.unsupported",
            serde_json::json!({
                "allowed": ["weighted", "round_robin", "least_latency", "least_cost", "quality_first", "failover"]
            }),
            "routingStrategy is not supported",
        ));
    }
    Ok(value)
}

fn fallback_mode(value: String) -> RequestResult<String> {
    let value = required_text(value, "fallbackMode", 32)?;
    if !matches!(
        value.as_str(),
        "none" | "sequential" | "same_supplier" | "cross_supplier"
    ) {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.accountGroup.fallbackMode.unsupported",
            serde_json::json!({
                "allowed": ["none", "sequential", "same_supplier", "cross_supplier"]
            }),
            "fallbackMode is not supported",
        ));
    }
    Ok(value)
}

/// Normalizes the declared vendor set: lowercase, trimmed, deduplicated, and
/// bounded so one group cannot declare an unbounded scope.
fn supported_vendors(values: Option<Vec<String>>) -> RequestResult<Vec<String>> {
    let Some(values) = values else {
        return Ok(Vec::new());
    };
    if values.len() > MAX_SUPPORTED_VENDORS {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.accountGroup.supportedVendors.maxItems",
            serde_json::json!({ "max": MAX_SUPPORTED_VENDORS }),
            format!("supportedVendors must contain at most {MAX_SUPPORTED_VENDORS} items"),
        ));
    }
    let mut normalized: Vec<String> = Vec::new();
    for value in values {
        let value = required_text(value, "supportedVendors", MAX_VENDOR_CODE_LENGTH)?;
        let value = value.to_ascii_lowercase();
        if !normalized.contains(&value) {
            normalized.push(value);
        }
    }
    Ok(normalized)
}
fn modalities(values: Option<Vec<String>>) -> RequestResult<Vec<String>> {
    let Some(values) = values else {
        return Ok(Vec::new());
    };
    let mut seen: Vec<String> = Vec::new();
    for value in values {
        let normalized = value.trim().to_lowercase();
        if !SUPPORTED_MODALITIES
            .iter()
            .any(|modality| *modality == normalized)
        {
            return Err(problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.accountGroup.modalities.subset",
                serde_json::json!({ "allowed": SUPPORTED_MODALITIES }),
                format!(
                    "modalities must be a subset of {}",
                    SUPPORTED_MODALITIES.join(", ")
                ),
            ));
        }
        if !seen.contains(&normalized) {
            seen.push(normalized);
        }
    }
    Ok(seen)
}

fn tags(values: Option<Vec<String>>) -> RequestResult<Vec<String>> {
    let Some(values) = values else {
        return Ok(Vec::new());
    };
    if values.len() > MAX_GROUP_TAGS {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.accountGroup.tags.maxItems",
            serde_json::json!({ "max": MAX_GROUP_TAGS }),
            format!("tags must contain at most {MAX_GROUP_TAGS} items"),
        ));
    }
    let mut seen: Vec<String> = Vec::new();
    for value in values {
        let normalized = value.trim().to_lowercase();
        if !SUPPORTED_TAGS.iter().any(|tag| *tag == normalized) {
            return Err(problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.accountGroup.tags.subset",
                serde_json::json!({ "allowed": SUPPORTED_TAGS }),
                format!("tags must be a subset of {}", SUPPORTED_TAGS.join(", ")),
            ));
        }
        if !seen.contains(&normalized) {
            seen.push(normalized);
        }
    }
    Ok(seen)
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

fn non_negative(value: i32, field: &str) -> RequestResult<i32> {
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

fn ensure_count(count: usize, field: &str) -> RequestResult<()> {
    if count > MAX_NESTED_ITEMS {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.field.maxItems",
            serde_json::json!({ "field": field, "max": MAX_NESTED_ITEMS }),
            format!("{field} must contain at most {MAX_NESTED_ITEMS} items"),
        ));
    }
    Ok(())
}

impl From<AdminUpstreamAccountGroupItem> for AccountGroupResponse {
    fn from(item: AdminUpstreamAccountGroupItem) -> Self {
        Self {
            id: item.id.to_string(),
            uuid: item.uuid,
            group_code: item.group_code,
            group_name: item.group_name,
            group_name_i18n: item.group_name_i18n,
            description: item.description,
            group_type: item.group_type,
            routing_strategy: item.routing_strategy,
            fallback_mode: item.fallback_mode,
            priority: item.priority,
            sale_multiplier: item.sale_multiplier,
            environment: item.environment,
            supported_vendors: item.supported_vendors,
            supported_models: item
                .supported_models
                .into_iter()
                .map(|entry| ModelListEntryResponse {
                    vendor_code: entry.vendor_code,
                    models: entry.models,
                })
                .collect(),
            modalities: item.modalities,
            tags: item.tags,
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
            billing_policy: item.billing_policy,
            member_count: item.member_count,
            is_default: item.is_default,
            status: item.status,
            version: item.version.to_string(),
            updated_at: item.updated_at,
        }
    }
}

#[cfg(test)]
mod billing_policy_tests {
    use super::normalize_billing_policy;
    use serde_json::json;

    #[test]
    fn accepts_a_valid_peak_window_policy() {
        let policy = json!({
            "mode": "time_window",
            "peakMultiplier": "1.2",
            "offPeakMultiplier": "0.6",
            "timeZone": "Asia/Shanghai",
            "peakWindows": [
                {
                    "windowCode": "peak_morning",
                    "daysOfWeek": [1, 2, 3, 4, 5],
                    "startTime": "09:00:00",
                    "endTime": "12:00:00",
                    "endDayOffset": 0
                }
            ],
            "holidayDates": ["2026-10-01"]
        });
        assert!(normalize_billing_policy(Some(policy)).is_ok());
    }

    #[test]
    fn rejects_invalid_mode_multiplier_clock_and_weekday() {
        for policy in [
            json!({"mode": "always"}),
            json!({"mode": "uniform_peak", "peakMultiplier": "0"}),
            json!({"mode": "uniform_peak", "offPeakMultiplier": "-0.5"}),
            json!({"mode": "time_window", "peakWindows": [{"daysOfWeek": [1], "startTime": "9:00", "endTime": "12:00:00"}]}),
            json!({"mode": "time_window", "peakWindows": [{"daysOfWeek": [8], "startTime": "09:00:00", "endTime": "12:00:00"}]}),
            json!({"mode": "time_window", "holidayDates": ["2026-13-40"]}),
        ] {
            assert!(normalize_billing_policy(Some(policy)).is_err());
        }
    }

    #[test]
    fn null_and_absent_both_clear_the_policy() {
        assert!(matches!(normalize_billing_policy(None), Ok(None)));
        assert!(matches!(
            normalize_billing_policy(Some(serde_json::Value::Null)),
            Ok(None)
        ));
    }
}

impl From<AdminUpstreamAccountGroupMemberItem> for MemberResponse {
    fn from(item: AdminUpstreamAccountGroupMemberItem) -> Self {
        Self {
            id: item.id.to_string(),
            account_id: item.account_id.to_string(),
            account_code: item.account_code,
            account_name: item.account_name,
            priority: item.priority,
            routing_weight: item.routing_weight,
            enabled: item.enabled,
            status: item.status,
        }
    }
}

#[cfg(test)]
mod support_preview_tests {
    use super::*;

    fn entry(vendor: &str, models: &[&str]) -> ModelListEntryInput {
        ModelListEntryInput {
            vendor_code: vendor.to_owned(),
            models: models.iter().map(|model| (*model).to_owned()).collect(),
        }
    }

    #[test]
    fn models_the_operator_removed_are_not_resurrected() {
        // The operator deselected gpt-4.1 from openai and kept only gpt-4o; the
        // seed must carry exactly that, so the catalog can only append.
        let seeded = seeded_from_existing(
            Some(vec![entry("openai", &["gpt-4o"])]),
            &["openai".to_owned()],
        );
        assert_eq!(vec![("openai".to_owned(), vec!["gpt-4o".to_owned()])], seeded);
    }

    #[test]
    fn a_deselected_vendor_is_dropped_from_the_preview() {
        // Deselecting a vendor has to actually remove it, otherwise the
        // checkbox appears to do nothing.
        let seeded = seeded_from_existing(
            Some(vec![entry("openai", &["gpt-4o"]), entry("anthropic", &["claude-3"])]),
            &["openai".to_owned()],
        );
        assert_eq!(1, seeded.len());
        assert_eq!("openai", seeded[0].0);
    }

    #[test]
    fn vendors_are_normalized_and_blank_entries_ignored() {
        let seeded = seeded_from_existing(
            Some(vec![entry(" OpenAI ", &[" gpt-4o ", " "]), entry("  ", &["x"])]),
            &["openai".to_owned()],
        );
        assert_eq!(vec![("openai".to_owned(), vec!["gpt-4o".to_owned()])], seeded);
    }

    #[test]
    fn a_missing_existing_payload_seeds_nothing() {
        assert!(seeded_from_existing(None, &["openai".to_owned()]).is_empty());
    }

    #[test]
    fn an_llm_group_lists_only_text_models() {
        // The vendor publishes a chat model and an image model; an `llm` group
        // must only prefill the chat one, or the whitelist editor offers a model
        // the group could never serve.
        assert!(model_matches_group_type(Some("text"), &[], "llm"));
        assert!(!model_matches_group_type(Some("image"), &[], "llm"));
        // Capability-only entries (no modalityCode) still decide by capability.
        assert!(model_matches_group_type(
            None,
            &["chat".to_owned()],
            "llm"
        ));
        assert!(!model_matches_group_type(
            None,
            &["image_generation".to_owned()],
            "llm"
        ));
    }

    #[test]
    fn a_mixed_group_lists_every_modality() {
        for modality in ["text", "image", "video", "audio", "music"] {
            assert!(
                model_matches_group_type(Some(modality), &[], "mixed"),
                "{modality} must survive a mixed group"
            );
        }
    }

    #[test]
    fn modality_prefixed_capabilities_match_their_group_type() {
        // Catalog capability spellings vary (`image_generation` vs `image`).
        assert!(model_matches_group_type(
            None,
            &["image_generation".to_owned()],
            "image"
        ));
        assert!(model_matches_group_type(
            None,
            &["video_generation".to_owned()],
            "video"
        ));
        assert!(model_matches_group_type(
            None,
            &["text".to_owned()],
            "llm"
        ));
    }

    #[test]
    fn an_unclassifiable_model_is_kept_rather_than_hidden() {
        // No modality and no capability: hiding it would make the operator
        // unable to configure a model the catalog cannot describe.
        assert!(model_matches_group_type(None, &[], "llm"));
        assert!(model_matches_group_type(Some("  "), &[], "image"));
    }

    #[test]
    fn unknown_group_types_do_not_narrow_the_catalog() {
        // `other` (and any future type) has no modality vocabulary; an empty
        // model list would be worse than a slightly wider one.
        assert!(group_type_modalities("other").is_none());
        assert!(model_matches_group_type(Some("image"), &[], "other"));
    }
}
