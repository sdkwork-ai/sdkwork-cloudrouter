use std::sync::Arc;

use axum::extract::{Path, Query, State};
use axum::http::HeaderMap;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde::Deserialize;
use serde::Serialize;

use crate::api::app_sql_subject::{
    map_optional_app_sql_subject, map_required_app_sql_subject, RequiredAppSqlScopedSubject,
    ResolvedAppSqlScopedSubject,
};
use sdkwork_utils_rust::http_api::cursor_window_page_info;
use sdkwork_utils_rust::{base64url_decode, base64url_encode};

use crate::api::response::{
    json_success_list_response, parse_offset_list_query, problem_from_wire_code, success_envelope,
    ApiResponseError,
};
use crate::domain::DomainError;
use crate::ports::{
    AcknowledgeAppNotificationCommand, AppNotificationCursor, AppNotificationFuture,
    AppNotificationItem, AppNotificationItems, AppNotificationQuery, AppNotificationStore,
    AppNotificationSubject, MarkAppNotificationPopupSeenCommand,
};

const DEFAULT_APP_ID: &str = "default";
const MAX_APP_ID_LEN: usize = 128;
const MAX_NOTIFICATION_ID_LEN: usize = 128;
const MAX_NOTIFICATION_CURSOR_LEN: usize = 1024;
const MAX_NOTIFICATION_CURSOR_EPOCH_MICROS: i64 = 253_402_300_799_999_999;
/// Upper bound on rows a legacy `page`-only request may make the handler
/// walk keyset pages past. Deployed offset-era clients page shallowly
/// (first page plus load-more); anything deeper must switch to the cursor
/// contract instead of amplifying one request into unbounded page walks.
const MAX_LEGACY_PAGE_OFFSET: i64 = 10_000;

#[derive(Clone)]
struct AppNotificationState {
    store: Arc<dyn AppNotificationStore + Send + Sync>,
    require_subject: bool,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct NotificationListQuery {
    app_id: Option<String>,
    include_archived: Option<bool>,
    page: Option<i64>,
    cursor: Option<String>,
    page_size: Option<i64>,
}

#[derive(Debug, Deserialize, Serialize)]
struct NotificationCursorPayload {
    read_sort: i64,
    priority: i64,
    sort_time_micros: i64,
    sort_id: i64,
}

fn encode_notification_cursor(cursor: &AppNotificationCursor) -> Result<String, DomainError> {
    let payload = NotificationCursorPayload {
        read_sort: cursor.read_sort,
        priority: cursor.priority,
        sort_time_micros: cursor.sort_time_micros,
        sort_id: cursor.sort_id,
    };
    serde_json::to_vec(&payload)
        .map(|value| base64url_encode(&value))
        .map_err(|_| DomainError::new("notification cursor serialization failed"))
}

fn decode_notification_cursor(value: &str) -> Result<AppNotificationCursor, String> {
    if value.is_empty() || value.len() > MAX_NOTIFICATION_CURSOR_LEN || value.trim() != value {
        return Err("cursor is invalid".to_owned());
    }
    let decoded = base64url_decode(value).ok_or_else(|| "cursor is invalid".to_owned())?;
    let payload = serde_json::from_slice::<NotificationCursorPayload>(&decoded)
        .map_err(|_| "cursor is invalid".to_owned())?;
    if !(0..=1).contains(&payload.read_sort)
        || payload.priority < i32::MIN as i64
        || payload.priority > i32::MAX as i64
        || !(0..=MAX_NOTIFICATION_CURSOR_EPOCH_MICROS).contains(&payload.sort_time_micros)
        || payload.sort_id <= 0
    {
        return Err("cursor is invalid".to_owned());
    }
    Ok(AppNotificationCursor {
        read_sort: payload.read_sort,
        priority: payload.priority,
        sort_time_micros: payload.sort_time_micros,
        sort_id: payload.sort_id,
    })
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct NotificationCommandQuery {
    app_id: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct NotificationMutationResponse {
    updated: bool,
    state: &'static str,
}

/// Fail-closed placeholder, consistent with its own mutations below: an
/// empty inbox would hide unread notifications on an unwired deployment.
struct UnavailableAppNotificationStore;

impl AppNotificationStore for UnavailableAppNotificationStore {
    fn list_notifications<'a>(
        &'a self,
        _query: AppNotificationQuery,
    ) -> AppNotificationFuture<'a, AppNotificationItems> {
        Box::pin(async move {
            Err(DomainError::new(
                "app notification store is unavailable without database configuration",
            ))
        })
    }

    fn mark_popup_seen<'a>(
        &'a self,
        _command: MarkAppNotificationPopupSeenCommand,
    ) -> AppNotificationFuture<'a, ()> {
        Box::pin(async {
            Err(DomainError::new(
                "app notification store is unavailable without database configuration",
            ))
        })
    }

    fn acknowledge<'a>(
        &'a self,
        _command: AcknowledgeAppNotificationCommand,
    ) -> AppNotificationFuture<'a, ()> {
        Box::pin(async {
            Err(DomainError::new(
                "app notification store is unavailable without database configuration",
            ))
        })
    }
}

pub fn app_notification_router() -> Router {
    app_notification_router_with_state(Arc::new(UnavailableAppNotificationStore), false)
}

pub fn app_notification_router_with_store(
    store: Arc<dyn AppNotificationStore + Send + Sync>,
) -> Router {
    app_notification_router_with_state(store, true)
}

fn app_notification_router_with_state(
    store: Arc<dyn AppNotificationStore + Send + Sync>,
    require_subject: bool,
) -> Router {
    Router::new()
        .route(
            "/app/v3/api/notification/notifications",
            get(list_notifications),
        )
        .route(
            "/app/v3/api/notification/notifications/{notification_id}/popup_seen",
            axum::routing::post(mark_popup_seen),
        )
        .route(
            "/app/v3/api/notification/notifications/{notification_id}/acknowledge",
            axum::routing::post(acknowledge),
        )
        .with_state(AppNotificationState {
            store,
            require_subject,
        })
}

async fn list_notifications(
    State(state): State<AppNotificationState>,
    ResolvedAppSqlScopedSubject(subject): ResolvedAppSqlScopedSubject,
    _headers: HeaderMap,
    Query(query): Query<NotificationListQuery>,
) -> Response {
    let subject = match map_optional_app_sql_subject(subject, state.require_subject, |scoped| {
        scoped.into()
    }) {
        Ok(subject) => subject,
        Err(error) => return error.into_response(),
    };
    // Cursor mode is canonical (PAGINATION_SPEC §3, API_SPEC §14.1): `page`
    // and `cursor` must never be combined in one request. Offset-era
    // clients deployed before the cursor migration still send `page`
    // alone (BirdCoder <= 0.2.3 polls ?page=1 every minute and answered
    // every poll with this 400); accept that legacy shape without a cursor
    // by walking keyset pages to the requested offset, bounded by
    // MAX_LEGACY_PAGE_OFFSET. `page` + `cursor` stays refused.
    if query.page.is_some() && query.cursor.is_some() {
        return bad_request(
            "page must not be combined with cursor pagination; omit page and pass cursor",
        );
    }
    let page_size = match parse_offset_list_query(None, query.page_size) {
        Ok(value) => value.page_size,
        Err(message) => return bad_request(&message),
    };
    let cursor = match query.cursor.as_deref().map(decode_notification_cursor).transpose() {
        Ok(cursor) => cursor,
        Err(message) => return bad_request(&message),
    };
    let legacy_offset = match query.page {
        None | Some(1) => 0,
        Some(page) if page > 1 => {
            match (page - 1)
                .checked_mul(page_size)
                .filter(|offset| *offset <= MAX_LEGACY_PAGE_OFFSET)
            {
                Some(offset) => offset,
                None => {
                    return bad_request(
                        "page is beyond the legacy pagination bound; omit page and pass cursor",
                    );
                }
            }
        }
        Some(_) => {
            return bad_request("page must be a positive page number; omit page and pass cursor");
        }
    };
    let Some(subject) = subject else {
        return json_success_list_response(
            None,
            Vec::<AppNotificationItem>::new(),
            cursor_window_page_info(
                usize::try_from(page_size).ok(),
                None,
                false,
            ),
        );
    };
    let app_id = match normalized_app_id(query.app_id.as_deref()) {
        Ok(app_id) => app_id,
        Err(error) => return error.into_response(),
    };
    let include_archived = query.include_archived.unwrap_or(false);

    let queried = list_notification_window(
        &state.store,
        subject,
        &app_id,
        include_archived,
        cursor,
        page_size,
        legacy_offset,
    )
    .await;
    match queried {
        Ok(items) => {
            let next_cursor = match items.next_cursor.as_ref().map(encode_notification_cursor) {
                Some(Ok(cursor)) => Some(cursor),
                Some(Err(error)) => {
                    return app_notification_error("app notifications are unavailable", error);
                }
                None => None,
            };
            json_success_list_response(
                None,
                items.items,
                cursor_window_page_info(
                    usize::try_from(items.page_size).ok(),
                    next_cursor,
                    items.has_more,
                ),
            )
        }
        Err(error) => app_notification_error("app notifications are unavailable", error),
    }
}

/// Fetch one cursor page, walking keyset pages past `legacy_offset` rows
/// when an offset-era client sent `page` instead of a cursor. Each fetch
/// stays bounded by `page_size` and discarded pages are dropped chunk by
/// chunk, so memory never exceeds one page. With `legacy_offset == 0` this
/// is exactly one store call on the canonical cursor path.
async fn list_notification_window(
    store: &Arc<dyn AppNotificationStore + Send + Sync>,
    subject: AppNotificationSubject,
    app_id: &str,
    include_archived: bool,
    cursor: Option<AppNotificationCursor>,
    page_size: i64,
    legacy_offset: i64,
) -> Result<AppNotificationItems, DomainError> {
    let mut remaining = legacy_offset;
    let mut walking_cursor = cursor;
    loop {
        let fetched = store
            .list_notifications(AppNotificationQuery {
                subject,
                app_id: app_id.to_owned(),
                include_archived,
                cursor: walking_cursor,
                page_size,
            })
            .await?;
        if remaining == 0 {
            return Ok(fetched);
        }
        let Some(next_cursor) = fetched.next_cursor.clone().filter(|_| fetched.has_more) else {
            return Ok(AppNotificationItems::new(
                Vec::new(),
                None,
                false,
                fetched.page_size,
            ));
        };
        remaining -= (fetched.items.len() as i64).min(remaining);
        walking_cursor = Some(next_cursor);
    }
}

async fn mark_popup_seen(
    State(state): State<AppNotificationState>,
    RequiredAppSqlScopedSubject(subject): RequiredAppSqlScopedSubject,
    _headers: HeaderMap,
    Path(notification_id): Path<String>,
    Query(query): Query<NotificationCommandQuery>,
) -> Response {
    let subject = map_required_app_sql_subject(subject, AppNotificationSubject::from);
    let app_id = match normalized_app_id(query.app_id.as_deref()) {
        Ok(app_id) => app_id,
        Err(error) => return error.into_response(),
    };
    let notification_id = match validate_notification_id(notification_id) {
        Ok(notification_id) => notification_id,
        Err(error) => return error.into_response(),
    };

    match state
        .store
        .mark_popup_seen(MarkAppNotificationPopupSeenCommand {
            subject,
            app_id,
            notification_id,
        })
        .await
    {
        Ok(()) => mutation_success("popup_seen"),
        Err(error) if error.is_not_found() => not_found(error.to_string()),
        Err(error) => app_notification_error("app notification popup state is unavailable", error),
    }
}

async fn acknowledge(
    State(state): State<AppNotificationState>,
    RequiredAppSqlScopedSubject(subject): RequiredAppSqlScopedSubject,
    _headers: HeaderMap,
    Path(notification_id): Path<String>,
    Query(query): Query<NotificationCommandQuery>,
) -> Response {
    let subject = map_required_app_sql_subject(subject, AppNotificationSubject::from);
    let app_id = match normalized_app_id(query.app_id.as_deref()) {
        Ok(app_id) => app_id,
        Err(error) => return error.into_response(),
    };
    let notification_id = match validate_notification_id(notification_id) {
        Ok(notification_id) => notification_id,
        Err(error) => return error.into_response(),
    };

    match state
        .store
        .acknowledge(AcknowledgeAppNotificationCommand {
            subject,
            app_id,
            notification_id,
        })
        .await
    {
        Ok(()) => mutation_success("acknowledged"),
        Err(error) if error.is_not_found() => not_found(error.to_string()),
        Err(error) => {
            app_notification_error("app notification acknowledgement is unavailable", error)
        }
    }
}

fn normalized_app_id(value: Option<&str>) -> Result<String, ApiResponseError> {
    let app_id = value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| DEFAULT_APP_ID.to_owned());
    if app_id.len() > MAX_APP_ID_LEN || !is_safe_identifier(&app_id) {
        return Err(bad_request("appId is invalid").into());
    }
    Ok(app_id)
}

fn validate_notification_id(value: String) -> Result<String, ApiResponseError> {
    let value = value.trim().to_owned();
    if value.is_empty() || value.len() > MAX_NOTIFICATION_ID_LEN || !is_safe_identifier(&value) {
        return Err(bad_request("notificationId is invalid").into());
    }
    Ok(value)
}

fn is_safe_identifier(value: &str) -> bool {
    value
        .bytes()
        .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.'))
}

fn mutation_success(state: &'static str) -> Response {
    Json(success_envelope(NotificationMutationResponse {
        updated: true,
        state,
    }))
    .into_response()
}

fn bad_request(message: &str) -> Response {
    problem_from_wire_code("4001", message).into_response()
}

fn not_found(message: String) -> Response {
    problem_from_wire_code("4040", message).into_response()
}

fn app_notification_error(context: &str, error: DomainError) -> Response {
    tracing::error!(error = %error, context, "app notification API failed");
    problem_from_wire_code("5000", context.to_owned()).into_response()
}

#[cfg(test)]
mod tests {
    use super::{decode_notification_cursor, encode_notification_cursor};
    use crate::ports::AppNotificationCursor;

    #[test]
    fn notification_cursor_round_trips_as_opaque_base64url() {
        let cursor = AppNotificationCursor {
            read_sort: 0,
            priority: 10,
            sort_time_micros: 1_782_531_200_123_456,
            sort_id: 42,
        };
        let encoded = encode_notification_cursor(&cursor).unwrap();
        assert!(!encoded.contains('{'));
        assert_eq!(cursor, decode_notification_cursor(&encoded).unwrap());
    }

    #[test]
    fn notification_cursor_rejects_invalid_or_out_of_range_values() {
        for value in ["", "not-base64url", "IA"] {
            assert!(decode_notification_cursor(value).is_err());
        }
        let bad_read_sort = sdkwork_utils_rust::base64url_encode(
            br#"{"read_sort":2,"priority":0,"sort_time_micros":1,"sort_id":1}"#,
        );
        assert!(decode_notification_cursor(&bad_read_sort).is_err());
        let zero_id = sdkwork_utils_rust::base64url_encode(
            br#"{"read_sort":0,"priority":0,"sort_time_micros":1,"sort_id":0}"#,
        );
        assert!(decode_notification_cursor(&zero_id).is_err());
        let oversized = "a".repeat(super::MAX_NOTIFICATION_CURSOR_LEN + 1);
        assert!(decode_notification_cursor(&oversized).is_err());
    }
}
