use std::collections::HashSet;

use axum::extract::rejection::{JsonRejection, QueryRejection};
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use sdkwork_cloudrouter_router_service::api::admin_sql_subject::RequiredAdminSqlScopedSubject;
use sdkwork_cloudrouter_router_service::ports::{
    AdminLlmProtocolConfig, AdminUpstreamResourceInput, AdminUpstreamResourceItem,
    AdminUpstreamSupplierAuthMethodInput, AdminUpstreamSupplierAuthMethodItem,
    AdminUpstreamSupplierEndpointInput, AdminUpstreamSupplierEndpointItem,
    AdminUpstreamSupplierInitialization, AdminUpstreamSupplierItem,
    SaveAdminUpstreamSupplierCommand,
};
use sdkwork_utils_rust::SdkWorkResultCode;
use serde::{Deserialize, Serialize};

use super::shared::{
    bounded_list_response, collection_item_response, decode_json, decode_query, domain_error,
    idempotency_uuid, item_response, list_query, list_response, no_content_response, not_found,
    optional_https_base_url, optional_text, parse_id, parse_if_match, parse_protocol_config,
    problem, problem_keyed, requested_at, required_text, subject, ListQuery, ProtocolConfigInput,
    RequestResult, UpstreamState, MAX_CODE_LENGTH, MAX_NESTED_ITEMS, MAX_PROTOCOLS, MAX_URL_LENGTH,
};
use super::{model_list, ModelListEntryInput, ModelListEntryResponse};

const MAX_NAME_LENGTH: usize = 200;
const MAX_DESCRIPTION_LENGTH: usize = 4_000;
/** 官方 vendor 上限，与 OpenAPI 契约 maxItems 保持一致 */
const MAX_ENDPOINT_VENDORS: usize = 9;
/** 供应商级支持厂商声明上限，与账号分组 supportedVendors 的上界保持一致 */
const MAX_SUPPORTED_VENDOR_CODES: usize = 50;
const SUPPLIER_CREATE_IDEMPOTENCY_SCOPE: i64 = 1_000_001;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct SupplierCreateRequest {
    supplier_code: Option<String>,
    supplier_name: String,
    display_name: Option<String>,
    description: Option<String>,
    supplier_type: String,
    default_vendor_code: Option<String>,
    supported_vendor_codes: Option<Vec<String>>,
    default_base_url: Option<String>,
    adapter_code: String,
    protocols: Vec<ProtocolConfigInput>,
    model_blacklist: Option<Vec<ModelListEntryInput>>,
    model_whitelist: Option<Vec<ModelListEntryInput>>,
    website_url: Option<String>,
    docs_url: Option<String>,
    region_code: Option<String>,
    environment: Option<i32>,
    sort_order: Option<i32>,
    status: Option<i32>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct SupplierUpdateRequest {
    supplier_name: Option<String>,
    display_name: Option<String>,
    description: Option<String>,
    supplier_type: Option<String>,
    default_vendor_code: Option<String>,
    supported_vendor_codes: Option<Vec<String>>,
    default_base_url: Option<String>,
    adapter_code: Option<String>,
    protocols: Option<Vec<ProtocolConfigInput>>,
    model_blacklist: Option<Vec<ModelListEntryInput>>,
    model_whitelist: Option<Vec<ModelListEntryInput>>,
    website_url: Option<String>,
    docs_url: Option<String>,
    region_code: Option<String>,
    environment: Option<i32>,
    sort_order: Option<i32>,
    status: Option<i32>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct EndpointReplaceRequest {
    items: Vec<EndpointRequestItem>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct EndpointRequestItem {
    endpoint_code: String,
    endpoint_name: String,
    base_url: String,
    protocol_code: Option<String>,
    region_code: Option<String>,
    environment: Option<i32>,
    priority: Option<i32>,
    routing_weight: Option<i32>,
    timeout_ms: Option<i32>,
    status: Option<i32>,
    vendor_codes: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AuthMethodReplaceRequest {
    items: Vec<AuthMethodRequestItem>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AuthMethodRequestItem {
    auth_method_code: String,
    auth_method_name: String,
    auth_type: String,
    config_schema: serde_json::Value,
    runtime_auth_config: serde_json::Value,
    priority: Option<i32>,
    status: Option<i32>,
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
struct SupplierResponse {
    id: String,
    uuid: String,
    supplier_code: String,
    supplier_name: String,
    display_name: String,
    description: Option<String>,
    supplier_type: String,
    default_vendor_code: Option<String>,
    supported_vendor_codes: Vec<String>,
    default_base_url: Option<String>,
    adapter_code: String,
    protocol_code: String,
    protocols: Vec<AdminLlmProtocolConfig>,
    model_blacklist: Vec<ModelListEntryResponse>,
    model_whitelist: Vec<ModelListEntryResponse>,
    website_url: Option<String>,
    docs_url: Option<String>,
    region_code: Option<String>,
    environment: i32,
    health_status: i32,
    sort_order: i32,
    status: i32,
    version: String,
    updated_at: String,
    balance_amount: Option<String>,
    balance_currency: Option<String>,
    balance_updated_at: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SupplierInitializationResponse {
    total: i32,
    created: i32,
    updated: i32,
    skipped: i32,
}

impl From<AdminUpstreamSupplierInitialization> for SupplierInitializationResponse {
    fn from(result: AdminUpstreamSupplierInitialization) -> Self {
        Self {
            total: result.total,
            created: result.created,
            updated: result.updated,
            skipped: result.skipped,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct EndpointResponse {
    id: String,
    endpoint_code: String,
    endpoint_name: String,
    base_url: String,
    protocol_code: Option<String>,
    region_code: Option<String>,
    environment: i32,
    priority: i32,
    routing_weight: i32,
    timeout_ms: Option<i32>,
    health_status: i32,
    status: i32,
    vendor_codes: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AuthMethodResponse {
    id: String,
    auth_method_code: String,
    auth_method_name: String,
    auth_type: String,
    config_schema: serde_json::Value,
    runtime_auth_config: serde_json::Value,
    priority: i32,
    status: i32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct ResourceResponse {
    id: String,
    resource_code: String,
    resource_group_code: String,
    grant_type: String,
    priority: i32,
    status: i32,
}

pub(super) fn routes() -> Router<UpstreamState> {
    Router::new()
        .route(
            "/backend/v3/api/ai/upstream_suppliers",
            get(list_suppliers).post(create_supplier),
        )
        .route(
            "/backend/v3/api/ai/upstream_suppliers/initialize",
            axum::routing::post(initialize_suppliers),
        )
        .route(
            "/backend/v3/api/ai/upstream_suppliers/{supplierId}",
            get(get_supplier)
                .patch(update_supplier)
                .delete(delete_supplier),
        )
        .route(
            "/backend/v3/api/ai/upstream_suppliers/{supplierId}/endpoints",
            get(list_endpoints).put(replace_endpoints),
        )
        .route(
            "/backend/v3/api/ai/upstream_suppliers/{supplierId}/auth_methods",
            get(list_auth_methods).put(replace_auth_methods),
        )
        .route(
            "/backend/v3/api/ai/upstream_suppliers/{supplierId}/resources",
            get(list_resources).put(replace_resources),
        )
}

async fn list_suppliers(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    query: Result<Query<ListQuery>, QueryRejection>,
) -> Response {
    let query = match decode_query(query).and_then(|query| list_query(subject(scoped), query)) {
        Ok(query) => query,
        Err(response) => return response.into_response(),
    };
    match state.store.list_suppliers(query).await {
        Ok(page) => list_response(
            sdkwork_cloudrouter_router_service::ports::AdminUpstreamPage {
                items: page.items.into_iter().map(SupplierResponse::from).collect(),
                page: page.page,
                page_size: page.page_size,
                total: page.total,
            },
        ),
        Err(error) => domain_error(error),
    }
}

async fn get_supplier(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state.store.get_supplier(subject(scoped), supplier_id).await {
        Ok(Some(item)) => item_response(StatusCode::OK, SupplierResponse::from(item)),
        Ok(None) => not_found("upstream supplier"),
        Err(error) => domain_error(error),
    }
}

async fn create_supplier(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    headers: HeaderMap,
    payload: Result<Json<SupplierCreateRequest>, JsonRejection>,
) -> Response {
    let scoped = subject(scoped);
    let uuid = match idempotency_uuid(&headers, &scoped, SUPPLIER_CREATE_IDEMPOTENCY_SCOPE) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload) {
        Ok(payload) => payload,
        Err(response) => return response.into_response(),
    };
    let command = match create_command(scoped, uuid, payload) {
        Ok(command) => command,
        Err(response) => return response.into_response(),
    };
    match state.store.save_supplier(command).await {
        Ok(item) => item_response(StatusCode::CREATED, SupplierResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

async fn initialize_suppliers(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
) -> Response {
    match state
        .store
        .initialize_suppliers(subject(scoped), requested_at())
        .await
    {
        Ok(result) => {
            item_response(StatusCode::OK, SupplierInitializationResponse::from(result))
        }
        Err(error) => domain_error(error),
    }
}

async fn update_supplier(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<SupplierUpdateRequest>, JsonRejection>,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload) {
        Ok(payload) => payload,
        Err(response) => return response.into_response(),
    };
    let scoped = subject(scoped);
    let existing = match state.store.get_supplier(scoped.clone(), supplier_id).await {
        Ok(Some(item)) => item,
        Ok(None) => return not_found("upstream supplier"),
        Err(error) => return domain_error(error),
    };
    let command = match update_command(scoped, existing, expected_version, payload) {
        Ok(command) => command,
        Err(response) => return response.into_response(),
    };
    match state.store.save_supplier(command).await {
        Ok(item) => item_response(StatusCode::OK, SupplierResponse::from(item)),
        Err(error) => domain_error(error),
    }
}

async fn delete_supplier(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
    headers: HeaderMap,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .delete_supplier(
            subject(scoped),
            supplier_id,
            expected_version,
            requested_at(),
        )
        .await
    {
        Ok(true) => no_content_response(),
        Ok(false) => not_found("upstream supplier"),
        Err(error) => domain_error(error),
    }
}

async fn list_endpoints(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .list_supplier_endpoints(subject(scoped), supplier_id)
        .await
    {
        Ok(items) => bounded_list_response(items.into_iter().map(EndpointResponse::from).collect()),
        Err(error) => domain_error(error),
    }
}

async fn replace_endpoints(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<EndpointReplaceRequest>, JsonRejection>,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload).and_then(endpoint_inputs) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .replace_supplier_endpoints(
            subject(scoped),
            supplier_id,
            expected_version,
            payload,
            requested_at(),
        )
        .await
    {
        Ok(items) => collection_item_response(
            supplier_id,
            items.into_iter().map(EndpointResponse::from).collect(),
        ),
        Err(error) => domain_error(error),
    }
}

async fn list_auth_methods(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .list_supplier_auth_methods(subject(scoped), supplier_id)
        .await
    {
        Ok(items) => {
            bounded_list_response(items.into_iter().map(AuthMethodResponse::from).collect())
        }
        Err(error) => domain_error(error),
    }
}

async fn replace_auth_methods(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<AuthMethodReplaceRequest>, JsonRejection>,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload).and_then(auth_method_inputs) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .replace_supplier_auth_methods(
            subject(scoped),
            supplier_id,
            expected_version,
            payload,
            requested_at(),
        )
        .await
    {
        Ok(items) => collection_item_response(
            supplier_id,
            items.into_iter().map(AuthMethodResponse::from).collect(),
        ),
        Err(error) => domain_error(error),
    }
}

async fn list_resources(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .list_supplier_resources(subject(scoped), supplier_id)
        .await
    {
        Ok(items) => bounded_list_response(items.into_iter().map(ResourceResponse::from).collect()),
        Err(error) => domain_error(error),
    }
}

async fn replace_resources(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path(supplier_id): Path<String>,
    headers: HeaderMap,
    payload: Result<Json<ResourceReplaceRequest>, JsonRejection>,
) -> Response {
    let supplier_id = match parse_id(supplier_id, "supplierId") {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let expected_version = match parse_if_match(&headers) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    let payload = match decode_json(payload).and_then(resource_inputs) {
        Ok(value) => value,
        Err(response) => return response.into_response(),
    };
    match state
        .store
        .replace_supplier_resources(
            subject(scoped),
            supplier_id,
            expected_version,
            payload,
            requested_at(),
        )
        .await
    {
        Ok(items) => collection_item_response(
            supplier_id,
            items.into_iter().map(ResourceResponse::from).collect(),
        ),
        Err(error) => domain_error(error),
    }
}

/// 自动生成唯一供应商编码：supplier-<16位随机hex>。
/// 数据库唯一索引（tenant+org+supplier_code）兜底保证唯一性。
fn generate_supplier_code() -> RequestResult<String> {
    let mut bytes = [0u8; 8];
    getrandom::fill(&mut bytes).map_err(|error| {
        problem(
            SdkWorkResultCode::InternalError,
            format!("failed to generate supplier code: {error}"),
        )
    })?;
    Ok(format!("supplier-{:016x}", u64::from_be_bytes(bytes)))
}

fn create_command(
    subject: sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
    uuid: String,
    request: SupplierCreateRequest,
) -> RequestResult<SaveAdminUpstreamSupplierCommand> {
    let supplier_name = required_text(request.supplier_name, "supplierName", MAX_NAME_LENGTH)?;
    let supplier_type = supplier_type(request.supplier_type)?;
    let default_vendor_code = optional_text(
        request.default_vendor_code,
        "defaultVendorCode",
        MAX_CODE_LENGTH,
    )?;
    if supplier_type == "official" && default_vendor_code.is_none() {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.supplier.defaultVendorCode.officialRequired",
            serde_json::Value::Null,
            "defaultVendorCode is required for official suppliers",
        ));
    }
    let supported_vendor_codes = resolve_supported_vendor_codes(
        request.supported_vendor_codes,
        &supplier_type,
        default_vendor_code.as_deref(),
        None,
    )?;
    let protocols = protocol_configs(request.protocols)?;
    let protocol_code = primary_protocol_code(&protocols);
    Ok(SaveAdminUpstreamSupplierCommand {
        subject,
        supplier_id: None,
        expected_version: None,
        uuid,
        supplier_code: match request.supplier_code {
            Some(value) => required_text(value, "supplierCode", MAX_CODE_LENGTH)?,
            None => generate_supplier_code()?,
        },
        display_name: request
            .display_name
            .map(|value| required_text(value, "displayName", MAX_NAME_LENGTH))
            .transpose()?
            .unwrap_or_else(|| supplier_name.clone()),
        supplier_name,
        description: optional_text(request.description, "description", MAX_DESCRIPTION_LENGTH)?,
        supplier_type,
        default_vendor_code,
        supported_vendor_codes,
        default_base_url: optional_https_base_url(
            request.default_base_url,
            "defaultBaseUrl",
            request.environment.unwrap_or(1),
        )?,
        adapter_code: required_text(request.adapter_code, "adapterCode", MAX_CODE_LENGTH)?,
        protocols,
        protocol_code,
        model_blacklist: model_list("supplier", request.model_blacklist)?,
        model_whitelist: model_list("supplier", request.model_whitelist)?,
        website_url: optional_text(request.website_url, "websiteUrl", MAX_URL_LENGTH)?,
        docs_url: optional_text(request.docs_url, "docsUrl", MAX_URL_LENGTH)?,
        region_code: optional_text(request.region_code, "regionCode", MAX_CODE_LENGTH)?,
        environment: request.environment.unwrap_or(1),
        sort_order: non_negative(request.sort_order.unwrap_or(0), "sortOrder")?,
        status: status(request.status.unwrap_or(1))?,
        requested_at: requested_at(),
    })
}

fn update_command(
    subject: sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
    existing: AdminUpstreamSupplierItem,
    expected_version: i64,
    request: SupplierUpdateRequest,
) -> RequestResult<SaveAdminUpstreamSupplierCommand> {
    let supplier_type = request
        .supplier_type
        .map(supplier_type)
        .transpose()?
        .unwrap_or(existing.supplier_type);
    let default_vendor_code = match request.default_vendor_code {
        Some(value) => optional_text(Some(value), "defaultVendorCode", MAX_CODE_LENGTH)?,
        None => existing.default_vendor_code,
    };
    if supplier_type == "official" && default_vendor_code.is_none() {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.supplier.defaultVendorCode.officialRequired",
            serde_json::Value::Null,
            "defaultVendorCode is required for official suppliers",
        ));
    }
    let supported_vendor_codes = resolve_supported_vendor_codes(
        request.supported_vendor_codes,
        &supplier_type,
        default_vendor_code.as_deref(),
        Some(&existing.supported_vendor_codes),
    )?;
    let protocols = match request.protocols {
        Some(inputs) => protocol_configs(inputs)?,
        None => existing.protocols,
    };
    let protocol_code = primary_protocol_code(&protocols);
    let model_blacklist = match request.model_blacklist {
        Some(inputs) => model_list("supplier", Some(inputs))?,
        None => existing.model_blacklist,
    };
    let model_whitelist = match request.model_whitelist {
        Some(inputs) => model_list("supplier", Some(inputs))?,
        None => existing.model_whitelist,
    };
    Ok(SaveAdminUpstreamSupplierCommand {
        subject,
        supplier_id: Some(existing.id),
        expected_version: Some(expected_version),
        uuid: existing.uuid,
        supplier_code: existing.supplier_code,
        supplier_name: request
            .supplier_name
            .map(|value| required_text(value, "supplierName", MAX_NAME_LENGTH))
            .transpose()?
            .unwrap_or(existing.supplier_name),
        display_name: request
            .display_name
            .map(|value| required_text(value, "displayName", MAX_NAME_LENGTH))
            .transpose()?
            .unwrap_or(existing.display_name),
        description: match request.description {
            Some(value) => optional_text(Some(value), "description", MAX_DESCRIPTION_LENGTH)?,
            None => existing.description,
        },
        supplier_type,
        default_vendor_code,
        supported_vendor_codes,
        default_base_url: match request.default_base_url {
            Some(value) => optional_https_base_url(
                Some(value),
                "defaultBaseUrl",
                request.environment.unwrap_or(existing.environment),
            )?,
            None => existing.default_base_url,
        },
        adapter_code: request
            .adapter_code
            .map(|value| required_text(value, "adapterCode", MAX_CODE_LENGTH))
            .transpose()?
            .unwrap_or(existing.adapter_code),
        protocols,
        protocol_code,
        model_blacklist,
        model_whitelist,
        website_url: match request.website_url {
            Some(value) => optional_text(Some(value), "websiteUrl", MAX_URL_LENGTH)?,
            None => existing.website_url,
        },
        docs_url: match request.docs_url {
            Some(value) => optional_text(Some(value), "docsUrl", MAX_URL_LENGTH)?,
            None => existing.docs_url,
        },
        region_code: match request.region_code {
            Some(value) => optional_text(Some(value), "regionCode", MAX_CODE_LENGTH)?,
            None => existing.region_code,
        },
        environment: request.environment.unwrap_or(existing.environment),
        sort_order: non_negative(
            request.sort_order.unwrap_or(existing.sort_order),
            "sortOrder",
        )?,
        status: status(request.status.unwrap_or(existing.status))?,
        requested_at: requested_at(),
    })
}

fn endpoint_inputs(
    request: EndpointReplaceRequest,
) -> RequestResult<Vec<AdminUpstreamSupplierEndpointInput>> {
    ensure_count(request.items.len(), "endpoints")?;
    request
        .items
        .into_iter()
        .map(|item| {
            Ok(AdminUpstreamSupplierEndpointInput {
                endpoint_code: required_text(item.endpoint_code, "endpointCode", MAX_CODE_LENGTH)?,
                endpoint_name: required_text(item.endpoint_name, "endpointName", MAX_NAME_LENGTH)?,
                base_url: required_text(item.base_url, "baseUrl", MAX_URL_LENGTH)?,
                protocol_code: optional_text(item.protocol_code, "protocolCode", MAX_CODE_LENGTH)?,
                region_code: optional_text(item.region_code, "regionCode", MAX_CODE_LENGTH)?,
                environment: item.environment.unwrap_or(1),
                priority: non_negative(item.priority.unwrap_or(0), "priority")?,
                routing_weight: non_negative(item.routing_weight.unwrap_or(100), "routingWeight")?,
                timeout_ms: positive_optional(item.timeout_ms, "timeoutMs")?,
                status: status(item.status.unwrap_or(1))?,
                vendor_codes: endpoint_vendor_codes(item.vendor_codes)?,
            })
        })
        .collect()
}

fn auth_method_inputs(
    request: AuthMethodReplaceRequest,
) -> RequestResult<Vec<AdminUpstreamSupplierAuthMethodInput>> {
    ensure_count(request.items.len(), "authMethods")?;
    request
        .items
        .into_iter()
        .map(|item| {
            if !item.config_schema.is_object() {
                return Err(problem_keyed(
                    SdkWorkResultCode::InvalidParameter,
                    "validation.admin.upstream.authMethod.configSchema.object",
                    serde_json::Value::Null,
                    "configSchema must be a JSON object",
                ));
            }
            if !item.runtime_auth_config.is_object() {
                return Err(problem_keyed(
                    SdkWorkResultCode::InvalidParameter,
                    "validation.admin.upstream.authMethod.runtimeAuthConfig.object",
                    serde_json::Value::Null,
                    "runtimeAuthConfig must be a JSON object",
                ));
            }
            Ok(AdminUpstreamSupplierAuthMethodInput {
                auth_method_code: required_text(
                    item.auth_method_code,
                    "authMethodCode",
                    MAX_CODE_LENGTH,
                )?,
                auth_method_name: required_text(
                    item.auth_method_name,
                    "authMethodName",
                    MAX_NAME_LENGTH,
                )?,
                auth_type: auth_type(item.auth_type)?,
                config_schema: item.config_schema,
                runtime_auth_config: item.runtime_auth_config,
                priority: non_negative(item.priority.unwrap_or(0), "priority")?,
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

fn supplier_type(value: String) -> RequestResult<String> {
    let value = required_text(value, "supplierType", 32)?;
    if !matches!(value.as_str(), "official" | "relay") {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.supplier.supplierType.enum",
            serde_json::json!({ "allowed": ["official", "relay"] }),
            "supplierType must be official or relay",
        ));
    }
    Ok(value)
}

fn protocol_configs(
    inputs: Vec<ProtocolConfigInput>,
) -> RequestResult<Vec<AdminLlmProtocolConfig>> {
    if inputs.is_empty() {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.supplier.protocols.minItems",
            serde_json::json!({ "min": 1 }),
            "at least one LLM protocol is required",
        ));
    }
    if inputs.len() > MAX_PROTOCOLS {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.supplier.protocols.maxItems",
            serde_json::json!({ "field": "protocols", "max": MAX_PROTOCOLS }),
            format!("protocols must contain at most {MAX_PROTOCOLS} items"),
        ));
    }
    inputs.into_iter().map(parse_protocol_config).collect()
}

/// 主协议 = protocols 列表首项（验证保证非空），用于列表展示与验证器兼容。
fn primary_protocol_code(protocols: &[AdminLlmProtocolConfig]) -> String {
    protocols
        .first()
        .map(|config| config.protocol_code.as_str())
        .unwrap_or("openai_chat_completions")
        .to_owned()
}

fn auth_type(value: String) -> RequestResult<String> {
    let value = required_text(value, "authType", 64)?;
    if !matches!(value.as_str(), "api_key" | "bearer_token" | "custom") {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.supplier.authType.unsupported",
            serde_json::Value::Null,
            "authType is not supported",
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

fn positive_optional(value: Option<i32>, field: &str) -> RequestResult<Option<i32>> {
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

/** 官方 vendor 多选：必填、去重、限长（与 OpenAPI vendorCodes minItems/maxItems 一致） */
fn endpoint_vendor_codes(value: Option<Vec<String>>) -> RequestResult<Vec<String>> {
    let Some(items) = value else {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.endpoint.vendors.required",
            serde_json::Value::Null,
            "vendorCodes is required; an endpoint must serve at least one official vendor",
        ));
    };
    if items.is_empty() {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.endpoint.vendors.required",
            serde_json::Value::Null,
            "vendorCodes is required; an endpoint must serve at least one official vendor",
        ));
    }
    if items.len() > MAX_ENDPOINT_VENDORS {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.endpoint.vendors.maxItems",
            serde_json::json!({ "max": MAX_ENDPOINT_VENDORS }),
            format!("vendorCodes must contain at most {MAX_ENDPOINT_VENDORS} official vendors"),
        ));
    }
    let mut seen = HashSet::with_capacity(items.len());
    let mut codes = Vec::with_capacity(items.len());
    for item in items {
        let code = item.trim();
        if code.is_empty() {
            return Err(problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.endpoint.vendors.blank",
                serde_json::Value::Null,
                "vendorCodes entries must be non-empty strings",
            ));
        }
        if !seen.insert(code.to_owned()) {
            return Err(problem_keyed(
                SdkWorkResultCode::InvalidParameter,
                "validation.admin.upstream.endpoint.vendors.unique",
                serde_json::json!({ "vendorCode": code }),
                "vendorCodes entries must be unique",
            ));
        }
        codes.push(code.to_owned());
    }
    Ok(codes)
}

/**
 * Resolves the supplier-level supported-vendor declaration.
 *
 * Normalization mirrors the account-group `supportedVendors` rules (trimmed,
 * lowercased, deduplicated, bounded): vendor codes are catalog identifiers
 * and must not accumulate case variants of the same vendor.
 *
 * - Official suppliers serve exactly their own vendor: the declaration is
 *   derived from the resolved `default_vendor_code`; an explicit input that
 *   disagrees is rejected instead of silently rewritten.
 * - Relay suppliers declare every vendor they can serve (multi-select). An
 *   omitted input keeps the existing declaration on update and means "not
 *   declared" on create; an explicit empty list clears the declaration.
 */
fn resolve_supported_vendor_codes(
    input: Option<Vec<String>>,
    supplier_type: &str,
    default_vendor_code: Option<&str>,
    existing: Option<&[String]>,
) -> RequestResult<Vec<String>> {
    let normalized = normalize_supported_vendor_codes(input)?;
    if supplier_type == "official" {
        let Some(code) = default_vendor_code else {
            // Unreachable: official creation/update rejects a missing default
            // vendor before this resolution runs.
            return Ok(existing.map(<[String]>::to_vec).unwrap_or_default());
        };
        let expected = vec![code.trim().to_ascii_lowercase()];
        if let Some(declared) = &normalized {
            if declared != &expected {
                return Err(problem_keyed(
                    SdkWorkResultCode::InvalidParameter,
                    "validation.admin.upstream.supplier.supportedVendorCodes.officialMismatch",
                    serde_json::json!({ "defaultVendorCode": expected[0] }),
                    "supportedVendorCodes for an official supplier must declare exactly its defaultVendorCode",
                ));
            }
        }
        return Ok(expected);
    }
    Ok(normalized
        .or_else(|| existing.map(<[String]>::to_vec))
        .unwrap_or_default())
}

fn normalize_supported_vendor_codes(
    input: Option<Vec<String>>,
) -> RequestResult<Option<Vec<String>>> {
    let Some(values) = input else {
        return Ok(None);
    };
    if values.len() > MAX_SUPPORTED_VENDOR_CODES {
        return Err(problem_keyed(
            SdkWorkResultCode::InvalidParameter,
            "validation.admin.upstream.supplier.supportedVendorCodes.maxItems",
            serde_json::json!({ "max": MAX_SUPPORTED_VENDOR_CODES }),
            format!(
                "supportedVendorCodes must contain at most {MAX_SUPPORTED_VENDOR_CODES} items"
            ),
        ));
    }
    let mut normalized: Vec<String> = Vec::new();
    for value in values {
        let value = required_text(value, "supportedVendorCodes", MAX_CODE_LENGTH)?
            .to_ascii_lowercase();
        if !normalized.contains(&value) {
            normalized.push(value);
        }
    }
    Ok(Some(normalized))
}

impl From<AdminUpstreamSupplierItem> for SupplierResponse {
    fn from(item: AdminUpstreamSupplierItem) -> Self {
        Self {
            id: item.id.to_string(),
            uuid: item.uuid,
            supplier_code: item.supplier_code,
            supplier_name: item.supplier_name,
            display_name: item.display_name,
            description: item.description,
            supplier_type: item.supplier_type,
            default_vendor_code: item.default_vendor_code,
            supported_vendor_codes: item.supported_vendor_codes,
            default_base_url: item.default_base_url,
            adapter_code: item.adapter_code,
            protocol_code: item.protocol_code,
            protocols: item.protocols,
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
            website_url: item.website_url,
            docs_url: item.docs_url,
            region_code: item.region_code,
            environment: item.environment,
            health_status: item.health_status,
            sort_order: item.sort_order,
            status: item.status,
            version: item.version.to_string(),
            updated_at: item.updated_at,
            balance_amount: item.balance_amount,
            balance_currency: item.balance_currency,
            balance_updated_at: item.balance_checked_at,
        }
    }
}

impl From<AdminUpstreamSupplierEndpointItem> for EndpointResponse {
    fn from(item: AdminUpstreamSupplierEndpointItem) -> Self {
        Self {
            id: item.id.to_string(),
            endpoint_code: item.endpoint_code,
            endpoint_name: item.endpoint_name,
            base_url: item.base_url,
            protocol_code: item.protocol_code,
            region_code: item.region_code,
            environment: item.environment,
            priority: item.priority,
            routing_weight: item.routing_weight,
            timeout_ms: item.timeout_ms,
            health_status: item.health_status,
            status: item.status,
            vendor_codes: item.vendor_codes,
        }
    }
}

#[cfg(test)]
mod supported_vendor_codes_tests {
    use super::*;

    fn subject() -> sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject {
        sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject {
            tenant_id: 100001,
            organization_id: 200001,
            operator_id: 300001,
            operator_type: 1,
        }
    }

    fn create_request(
        supplier_type: &str,
        default_vendor_code: Option<&str>,
        supported_vendor_codes: Option<Vec<String>>,
    ) -> SupplierCreateRequest {
        SupplierCreateRequest {
            supplier_code: None,
            supplier_name: "Supplier".to_owned(),
            display_name: None,
            description: None,
            supplier_type: supplier_type.to_owned(),
            default_vendor_code: default_vendor_code.map(str::to_owned),
            supported_vendor_codes,
            default_base_url: None,
            adapter_code: "openai".to_owned(),
            protocols: vec![ProtocolConfigInput {
                protocol_code: "openai_chat_completions".to_owned(),
                base_url: "https://api.example.com/v1".to_owned(),
            }],
            model_blacklist: None,
            model_whitelist: None,
            website_url: None,
            docs_url: None,
            region_code: None,
            environment: None,
            sort_order: None,
            status: None,
        }
    }

    #[test]
    fn relay_declaration_is_normalized_and_deduplicated() {
        let command = create_command(
            subject(),
            "test-uuid".to_owned(),
            create_request(
                "relay",
                None,
                Some(vec![
                    " OpenAI ".to_owned(),
                    "anthropic".to_owned(),
                    "OPENAI".to_owned(),
                ]),
            ),
        )
        .expect("relay create");
        assert_eq!(
            command.supported_vendor_codes,
            vec!["openai".to_owned(), "anthropic".to_owned()]
        );
    }

    #[test]
    fn relay_declaration_defaults_to_undeclared() {
        let command = create_command(
            subject(),
            "test-uuid".to_owned(),
            create_request("relay", None, None),
        )
        .expect("relay create");
        assert!(command.supported_vendor_codes.is_empty());
    }

    #[test]
    fn official_declaration_is_derived_from_default_vendor() {
        let command = create_command(
            subject(),
            "test-uuid".to_owned(),
            create_request("official", Some("OpenAI"), None),
        )
        .expect("official create");
        assert_eq!(command.supported_vendor_codes, vec!["openai".to_owned()]);
    }

    #[test]
    fn official_declaration_must_match_default_vendor() {
        let error = create_command(
            subject(),
            "test-uuid".to_owned(),
            create_request(
                "official",
                Some("openai"),
                Some(vec!["anthropic".to_owned()]),
            ),
        )
        .expect_err("official mismatch must be rejected");
        assert!(!error.into_response().status().is_success());
    }

    #[test]
    fn declaration_is_bounded() {
        let values = (0..=MAX_SUPPORTED_VENDOR_CODES)
            .map(|index| format!("vendor-{index}"))
            .collect();
        let error = create_command(
            subject(),
            "test-uuid".to_owned(),
            create_request("relay", None, Some(values)),
        )
        .expect_err("oversized declaration must be rejected");
        assert!(!error.into_response().status().is_success());
    }
}

impl From<AdminUpstreamSupplierAuthMethodItem> for AuthMethodResponse {
    fn from(item: AdminUpstreamSupplierAuthMethodItem) -> Self {
        Self {
            id: item.id.to_string(),
            auth_method_code: item.auth_method_code,
            auth_method_name: item.auth_method_name,
            auth_type: item.auth_type,
            config_schema: item.config_schema,
            runtime_auth_config: item.runtime_auth_config,
            priority: item.priority,
            status: item.status,
        }
    }
}

impl From<AdminUpstreamResourceItem> for ResourceResponse {
    fn from(item: AdminUpstreamResourceItem) -> Self {
        Self {
            id: item.id.to_string(),
            resource_code: item.resource_code,
            resource_group_code: item.resource_group_code,
            grant_type: item.grant_type,
            priority: item.priority,
            status: item.status,
        }
    }
}
