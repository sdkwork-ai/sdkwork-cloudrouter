//! Admin authentication settings: one merged snapshot plus its PATCH endpoint.
//!
//! The module is split by responsibility so each file owns one shape of the
//! contract: `request` holds the PATCH body, `merge` validates and merges it
//! into the stored snapshot, and `response` maps the snapshot back onto the
//! wire. The router and handlers stay here.

mod merge;
mod request;
mod response;

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::HeaderMap;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};

use crate::api::command_error::{
    command_error_from_request_id as request_id_error, command_error_response,
    system_error_response, ApiCommandError,
};
use crate::api::request_id::generate_server_request_id;
use crate::api::response::{bad_request, success_envelope};
use crate::api::text_normalization::parse_json_body;
use crate::application::EntityUuidGenerator;
use crate::ports::{
    AdminAuthSettings, AdminAuthSettingsStore, AdminAuthSettingsSubject, GetAdminAuthSettingsQuery,
    UpdateAdminAuthSettingsCommand, MAX_AUTH_SESSION_TTL_DAYS, MIN_AUTH_SESSION_TTL_DAYS,
};
use merge::merge_update_request;
use request::AdminAuthSettingsUpdateRequest;
use response::to_response;
use sdkwork_utils_rust::datetime::current_timestamp_string;

#[derive(Clone)]
struct AdminAuthSettingsState {
    store: Arc<dyn AdminAuthSettingsStore + Send + Sync>,
    entity_uuid_generator: Arc<dyn EntityUuidGenerator + Send + Sync>,
    /// Verifier-bounded maximum the login issuer may sign for this deployment.
    max_session_ttl_days: u32,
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

#[cfg(test)]
mod tests;
