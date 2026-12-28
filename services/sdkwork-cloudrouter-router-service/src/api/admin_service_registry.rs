//! Admin HTTP API for the sdkwork-discovery service registry (服务注册中心).
//!
//! These routes expose the discovery registry's control plane to the Cloud
//! Router admin console: list every registered instance (live or expired),
//! list live services, preview the targets dispatch would use, and
//! register / renew / deregister an instance. All data comes from the same
//! `discovery_service_instance` partition the discovery resolver serves.

use std::collections::BTreeMap;
use std::sync::Arc;

use axum::extract::{Path, Query, State};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post, put};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};

use crate::api::admin_sql_subject::{RequiredAdminSqlScopedSubject, SqlScopedAdminSubject};
use crate::api::response::{
    json_created_response, json_success_list_response, json_success_response, new_trace_id,
    offset_page_info, parse_offset_list_query, problem_from_wire_code, validation_problem,
};
use crate::ports::{
    AdminRegistryAuditEntry, AdminServiceRegistryStore, RegisterAdminRegistryInstanceCommand,
};

const MAX_TEXT_LEN: usize = 128;
const MAX_ENDPOINT_LEN: usize = 2048;
const MAX_LEASE_TTL_SECONDS: u64 = 86_400;
const DEFAULT_LEASE_TTL_SECONDS: u64 = 30;

#[derive(Clone)]
struct AdminServiceRegistryState {
    store: Arc<dyn AdminServiceRegistryStore + Send + Sync>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(deny_unknown_fields)]
struct AdminRegistryListQuery {
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<String>,
    service: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminRegistryRegisterRequest {
    service_name: Option<String>,
    instance_id: Option<String>,
    endpoint: Option<String>,
    version: Option<String>,
    region: Option<String>,
    zone: Option<String>,
    weight: Option<u32>,
    priority: Option<u32>,
    lease_ttl_seconds: Option<u64>,
    metadata: Option<BTreeMap<String, String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminRegistryRenewRequest {
    lease_ttl_seconds: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminRegistryRegistrationResponse {
    lease_id: String,
    instance_id: String,
    endpoint: String,
    expires_at_ms: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminRegistryServicesResponse {
    services: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminRegistryDiscoverResponse {
    service_name: String,
    targets: Vec<crate::ports::AdminRegistryTargetItem>,
}

pub fn admin_service_registry_router_with_store(
    store: Arc<dyn AdminServiceRegistryStore + Send + Sync>,
) -> Router {
    Router::new()
        .route(
            "/backend/v3/api/system/service_registry/instances",
            get(list_instances).post(register_instance),
        )
        .route(
            "/backend/v3/api/system/service_registry/instances/{service_name}/{instance_id}",
            axum::routing::delete(deregister_instance),
        )
        .route(
            "/backend/v3/api/system/service_registry/instances/{service_name}/{instance_id}/renew",
            put(renew_instance),
        )
        .route(
            "/backend/v3/api/system/service_registry/services",
            get(list_services),
        )
        .route(
            "/backend/v3/api/system/service_registry/services/{service_name}/discover",
            get(discover_service),
        )
        .with_state(AdminServiceRegistryState { store })
}

fn require_token(value: Option<&str>, field: &str, max_len: usize) -> Result<String, Response> {
    let value = value.unwrap_or_default().trim();
    if value.is_empty() {
        return Err(validation_problem(format!("{field} is required")).into_response());
    }
    if value.chars().count() > max_len {
        return Err(validation_problem(format!("{field} is too long")).into_response());
    }
    Ok(value.to_owned())
}

async fn list_instances(
    State(state): State<AdminServiceRegistryState>,
    RequiredAdminSqlScopedSubject(_scoped): RequiredAdminSqlScopedSubject,
    Query(query): Query<AdminRegistryListQuery>,
) -> Response {
    let page = match parse_offset_list_query(query.page, query.page_size) {
        Ok(page) => page,
        Err(message) => return validation_problem(message).into_response(),
    };
    let service = query
        .service
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty());
    match state
        .store
        .list_instances(
            service,
            query.q.as_deref(),
            page.page_size.max(1),
            page.offset.max(0),
        )
        .await
    {
        Ok((items, total)) => json_success_list_response(
            None,
            items,
            offset_page_info(page.page_no, page.page_size, total),
        ),
        Err(error) => system_error("service registry list is unavailable", error),
    }
}

async fn list_services(
    State(state): State<AdminServiceRegistryState>,
    RequiredAdminSqlScopedSubject(_scoped): RequiredAdminSqlScopedSubject,
) -> Response {
    match state.store.list_services().await {
        Ok(items) => json_success_response(None, AdminRegistryServicesResponse { services: items }),
        Err(error) => system_error("service registry services are unavailable", error),
    }
}

async fn discover_service(
    State(state): State<AdminServiceRegistryState>,
    RequiredAdminSqlScopedSubject(_scoped): RequiredAdminSqlScopedSubject,
    Path(service_name): Path<String>,
) -> Response {
    let service_name = match require_token(Some(&service_name), "serviceName", MAX_TEXT_LEN) {
        Ok(value) => value,
        Err(response) => return response,
    };
    match state.store.discover(&service_name).await {
        Ok(items) => json_success_response(
            None,
            AdminRegistryDiscoverResponse {
                service_name,
                targets: items,
            },
        ),
        Err(error) => system_error("service discovery preview failed", error),
    }
}

async fn register_instance(
    State(state): State<AdminServiceRegistryState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Json(payload): Json<AdminRegistryRegisterRequest>,
) -> Response {
    let service_name =
        match require_token(payload.service_name.as_deref(), "serviceName", MAX_TEXT_LEN) {
            Ok(value) => value,
            Err(response) => return response,
        };
    let instance_id =
        match require_token(payload.instance_id.as_deref(), "instanceId", MAX_TEXT_LEN) {
            Ok(value) => value,
            Err(response) => return response,
        };
    let endpoint = match require_token(payload.endpoint.as_deref(), "endpoint", MAX_ENDPOINT_LEN) {
        Ok(value) => value,
        Err(response) => return response,
    };
    let lease_ttl_seconds = payload
        .lease_ttl_seconds
        .unwrap_or(DEFAULT_LEASE_TTL_SECONDS)
        .clamp(1, MAX_LEASE_TTL_SECONDS);
    let audit_service = service_name.clone();
    let audit_instance = instance_id.clone();
    let command = RegisterAdminRegistryInstanceCommand {
        service_name,
        instance_id,
        endpoint,
        version: payload.version.unwrap_or_else(|| "admin".to_owned()),
        region: payload.region.unwrap_or_default(),
        zone: payload.zone.unwrap_or_default(),
        weight: payload.weight.unwrap_or(100),
        priority: payload.priority.unwrap_or(100),
        lease_ttl_seconds,
        metadata: payload.metadata.unwrap_or_default(),
    };
    match state.store.register(command).await {
        Ok(registration) => {
            audit_registry(
                &state,
                &scoped,
                "service_registry.instance.register",
                &audit_service,
                &audit_instance,
                serde_json::json!({
                    "endpoint": registration.endpoint,
                    "leaseExpiresAtMs": registration.expires_at_ms.to_string(),
                }),
            )
            .await;
            json_created_response(
                None,
                AdminRegistryRegistrationResponse {
                    lease_id: registration.lease_id,
                    instance_id: registration.instance_id,
                    endpoint: registration.endpoint,
                    expires_at_ms: registration.expires_at_ms,
                },
            )
        }
        Err(error) => system_error("service registry register failed", error),
    }
}

async fn renew_instance(
    State(state): State<AdminServiceRegistryState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path((service_name, instance_id)): Path<(String, String)>,
    body: Option<Json<AdminRegistryRenewRequest>>,
) -> Response {
    let service_name = match require_token(Some(&service_name), "serviceName", MAX_TEXT_LEN) {
        Ok(value) => value,
        Err(response) => return response,
    };
    let instance_id = match require_token(Some(&instance_id), "instanceId", MAX_TEXT_LEN) {
        Ok(value) => value,
        Err(response) => return response,
    };
    let lease_ttl_seconds = body
        .and_then(|Json(request)| request.lease_ttl_seconds)
        .unwrap_or(DEFAULT_LEASE_TTL_SECONDS)
        .clamp(1, MAX_LEASE_TTL_SECONDS);
    match state
        .store
        .renew(&service_name, &instance_id, lease_ttl_seconds)
        .await
    {
        Ok(Some(registration)) => {
            audit_registry(
                &state,
                &scoped,
                "service_registry.instance.renew",
                &service_name,
                &instance_id,
                serde_json::json!({
                    "leaseExpiresAtMs": registration.expires_at_ms.to_string(),
                }),
            )
            .await;
            json_success_response(
                None,
                AdminRegistryRegistrationResponse {
                    lease_id: registration.lease_id,
                    instance_id: registration.instance_id,
                    endpoint: registration.endpoint,
                    expires_at_ms: registration.expires_at_ms,
                },
            )
        }
        Ok(None) => {
            problem_from_wire_code("40401", "registry instance was not found").into_response()
        }
        Err(error) => system_error("service registry renew failed", error),
    }
}

async fn deregister_instance(
    State(state): State<AdminServiceRegistryState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    Path((service_name, instance_id)): Path<(String, String)>,
) -> Response {
    let service_name = match require_token(Some(&service_name), "serviceName", MAX_TEXT_LEN) {
        Ok(value) => value,
        Err(response) => return response,
    };
    let instance_id = match require_token(Some(&instance_id), "instanceId", MAX_TEXT_LEN) {
        Ok(value) => value,
        Err(response) => return response,
    };
    match state.store.deregister(&service_name, &instance_id).await {
        Ok(changed) => {
            audit_registry(
                &state,
                &scoped,
                "service_registry.instance.deregister",
                &service_name,
                &instance_id,
                serde_json::json!({ "changed": changed }),
            )
            .await;
            crate::api::response::no_content_response(None)
        }
        Err(error) => system_error("service registry deregister failed", error),
    }
}

const AUDIT_TARGET_TYPE: &str = "service_registry_instance";

/// Writes an admin audit row for a registry mutation. Audit failures are
/// logged but never turn a completed mutation into an error response.
async fn audit_registry(
    state: &AdminServiceRegistryState,
    scoped: &SqlScopedAdminSubject,
    action: &'static str,
    service_name: &str,
    instance_id: &str,
    change: serde_json::Value,
) {
    let entry = AdminRegistryAuditEntry {
        uuid: new_trace_id(),
        request_id: new_trace_id(),
        tenant_id: scoped.tenant_id,
        organization_id: scoped.organization_id,
        operator_id: scoped.operator_id,
        operator_type: scoped.operator_type,
        action,
        target_type: AUDIT_TARGET_TYPE,
        target_id: format!("{service_name}/{instance_id}"),
        change_summary: change,
    };
    if let Err(error) = state.store.record_audit(entry).await {
        tracing::warn!(%error, action, "service registry admin audit write failed");
    }
}

fn system_error(context: &'static str, error: crate::domain::DomainError) -> Response {
    tracing::error!(context, error = %error, "service registry admin operation failed");
    problem_from_wire_code("5000", "An internal error occurred").into_response()
}
