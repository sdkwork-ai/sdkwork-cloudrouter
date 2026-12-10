//! Admin data-center surface (`/backend/v3/api/datacenter/*`).
//!
//! The admin "数据中心" (Data Center) module owns a governance plane: data
//! sources with write-only credentials, the landed-table and dataset catalogs,
//! governed export jobs, and the access audit trail. This module is the HTTP
//! boundary; every read is scoped by [`RequiredAdminSqlScopedSubject`] and the
//! store injects the workspace predicate server-side.
//!
//! Wire contract (`API_SPEC.md` §14/§15):
//! - lists answer `data.items` + `data.pageInfo`;
//! - every `int64` field crosses the wire as a decimal string;
//! - failures use `application/problem+json` through the shared response mapper.

use std::sync::Arc;

use axum::extract::rejection::QueryRejection;
use axum::extract::{Extension, Query, State};
use axum::response::Response;
use axum::routing::get;
use axum::Router;
use sdkwork_web_core::WebRequestContext;
use serde::{Deserialize, Serialize};

use crate::api::admin_sql_subject::{RequiredAdminSqlScopedSubject, SqlScopedAdminSubject};
use crate::api::command_error::system_error_response;
use crate::api::response::{
    bad_request, json_success_list_response, json_success_response, normalize_list_search_query,
    offset_page_info, parse_offset_list_query,
};
use crate::ports::{
    DataCenterAuditAction, DataCenterAuditEntry, DataCenterAuditItem, DataCenterExportItem,
    DataCenterOverview, DataCenterSourceItem, DataCenterStore, DataCenterStoreQuery,
    DataCenterSubject, DataCenterTableItem,
};

/// Upper bound for one page of the governance lists.
const MAX_LIST_PAGE_SIZE: i64 = 200;

#[derive(Clone)]
struct DataCenterState {
    store: Arc<dyn DataCenterStore + Send + Sync>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(deny_unknown_fields)]
struct DataCenterListQuery {
    page: Option<i64>,
    page_size: Option<i64>,
    q: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DataCenterOverviewResponse {
    /// Exact decimal strings (`API_SPEC.md` §13.6): int64 counters must never be
    /// rendered as JSON numbers the browser would round.
    sources: String,
    tables: String,
    today_instances: String,
    pending_exports: String,
    success_rate: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DataCenterSourceResponse {
    id: String,
    name: String,
    kind: String,
    health: String,
    table_count: i64,
    last_tested_at: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DataCenterTableResponse {
    id: String,
    name: String,
    kind: String,
    row_count: String,
    column_count: i32,
    owner: String,
    updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DataCenterExportResponse {
    id: String,
    dataset_name: String,
    status: String,
    row_count: String,
    requested_by: String,
    expires_at: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DataCenterAuditResponse {
    id: String,
    actor: String,
    action: String,
    object: String,
    row_count: String,
    result: String,
    at: String,
}

/// Mounts the data-center surface.
pub fn admin_data_center_router_with_store(
    store: Arc<dyn DataCenterStore + Send + Sync>,
) -> Router {
    Router::new()
        .route("/backend/v3/api/datacenter/overview", get(fetch_overview))
        .route(
            "/backend/v3/api/datacenter/data_sources",
            get(fetch_sources),
        )
        .route("/backend/v3/api/datacenter/tables", get(fetch_tables))
        .route("/backend/v3/api/datacenter/exports", get(fetch_exports))
        .route("/backend/v3/api/datacenter/audits", get(fetch_audits))
        .with_state(DataCenterState { store })
}

async fn fetch_overview(
    State(state): State<DataCenterState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    request_context: Option<Extension<WebRequestContext>>,
) -> Response {
    let subject = data_center_subject(scoped, request_context.as_ref());
    match state.store.load_overview(subject).await {
        Ok(overview) => json_success_response(None, DataCenterOverviewResponse::from(overview)),
        Err(error) => system_error_response("data center overview is unavailable", error),
    }
}

async fn fetch_sources(
    State(state): State<DataCenterState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    request_context: Option<Extension<WebRequestContext>>,
    query: Result<Query<DataCenterListQuery>, QueryRejection>,
) -> Response {
    let Ok(Query(request)) = query else {
        return bad_request("query parameters are invalid");
    };
    let window = match parse_list_page_window(request) {
        Ok(window) => window,
        Err(message) => return bad_request(message),
    };
    let subject = data_center_subject(scoped, request_context.as_ref());
    match state
        .store
        .list_sources(window.query(subject))
        .await
    {
        Ok(page) => data_center_list_response(
            page.items
                .into_iter()
                .map(DataCenterSourceResponse::from)
                .collect(),
            page.total,
            window.page_no,
            window.page_size,
        ),
        Err(error) => system_error_response("data center sources are unavailable", error),
    }
}

async fn fetch_tables(
    State(state): State<DataCenterState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    request_context: Option<Extension<WebRequestContext>>,
    query: Result<Query<DataCenterListQuery>, QueryRejection>,
) -> Response {
    let Ok(Query(request)) = query else {
        return bad_request("query parameters are invalid");
    };
    let window = match parse_list_page_window(request) {
        Ok(window) => window,
        Err(message) => return bad_request(message),
    };
    let subject = data_center_subject(scoped, request_context.as_ref());
    match state.store.list_tables(window.query(subject)).await {
        Ok(page) => data_center_list_response(
            page.items
                .into_iter()
                .map(DataCenterTableResponse::from)
                .collect(),
            page.total,
            window.page_no,
            window.page_size,
        ),
        Err(error) => system_error_response("data center tables are unavailable", error),
    }
}

async fn fetch_exports(
    State(state): State<DataCenterState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    request_context: Option<Extension<WebRequestContext>>,
    query: Result<Query<DataCenterListQuery>, QueryRejection>,
) -> Response {
    let Ok(Query(request)) = query else {
        return bad_request("query parameters are invalid");
    };
    let window = match parse_list_page_window(request) {
        Ok(window) => window,
        Err(message) => return bad_request(message),
    };
    let subject = data_center_subject(scoped, request_context.as_ref());
    match state.store.list_exports(window.query(subject)).await {
        Ok(page) => data_center_list_response(
            page.items
                .into_iter()
                .map(DataCenterExportResponse::from)
                .collect(),
            page.total,
            window.page_no,
            window.page_size,
        ),
        Err(error) => system_error_response("data center exports are unavailable", error),
    }
}

async fn fetch_audits(
    State(state): State<DataCenterState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    request_context: Option<Extension<WebRequestContext>>,
    query: Result<Query<DataCenterListQuery>, QueryRejection>,
) -> Response {
    let Ok(Query(request)) = query else {
        return bad_request("query parameters are invalid");
    };
    let window = match parse_list_page_window(request) {
        Ok(window) => window,
        Err(message) => return bad_request(message),
    };
    let subject = data_center_subject(scoped, request_context.as_ref());
    let page = match state
        .store
        .list_audits(window.query(subject.clone()))
        .await
    {
        Ok(page) => page,
        Err(error) => {
            return system_error_response("data center audit trail is unavailable", error)
        }
    };
    // Reading the audit trail is itself a data action (design §5.14). A failure
    // to record it must not hide the rows the operator is entitled to read.
    let mut audit_entry =
        DataCenterAuditEntry::new(subject, DataCenterAuditAction::Query, "audit_log", "audits")
            .with_detail("list data access audit trail");
    audit_entry.row_count = page.total;
    if let Err(error) = state.store.record_audit(audit_entry).await {
        tracing::warn!(error = %error, "failed to record the data center audit-trail read");
    }
    data_center_list_response(
        page.items
            .into_iter()
            .map(DataCenterAuditResponse::from)
            .collect(),
        page.total,
        window.page_no,
        window.page_size,
    )
}

struct ListWindow {
    page_no: i64,
    page_size: i64,
    offset: i64,
    search: Option<String>,
}

impl ListWindow {
    /// Store-level query: search, counting, and the page window are applied
    /// in SQL (`PAGINATION_SPEC.md` §2) — the handler never materializes the
    /// workspace slice to filter or page it in memory.
    fn query(&self, subject: DataCenterSubject) -> DataCenterStoreQuery {
        DataCenterStoreQuery {
            subject,
            search: self.search.clone(),
            offset: self.offset,
            limit: self.page_size,
        }
    }
}

fn parse_list_page_window(request: DataCenterListQuery) -> Result<ListWindow, String> {
    if let Some(page_size) = request.page_size {
        if !(1..=MAX_LIST_PAGE_SIZE).contains(&page_size) {
            return Err(format!(
                "page_size must be between 1 and {MAX_LIST_PAGE_SIZE}"
            ));
        }
    }
    let pagination = parse_offset_list_query(request.page, request.page_size)?;
    let page_size = pagination.page_size.min(MAX_LIST_PAGE_SIZE).max(1);
    let offset = pagination
        .page_no
        .saturating_sub(1)
        .checked_mul(page_size)
        .unwrap_or(i64::MAX);
    Ok(ListWindow {
        page_no: pagination.page_no,
        page_size,
        offset,
        search: normalize_list_search_query(request.q, "q")?,
    })
}

/// Renders one store-bounded page as `data.items` + `data.pageInfo`.
fn data_center_list_response<T: Serialize>(
    items: Vec<T>,
    total: i64,
    page_no: i64,
    page_size: i64,
) -> Response {
    json_success_list_response(None, items, offset_page_info(page_no, page_size, total))
}

fn data_center_subject(
    scoped: SqlScopedAdminSubject,
    request_context: Option<&Extension<WebRequestContext>>,
) -> DataCenterSubject {
    let operator_name = request_context.and_then(|extension| {
        extension
            .0
            .principal()
            .and_then(|principal| principal.display_name())
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_owned)
    });
    DataCenterSubject {
        tenant_id: scoped.tenant_id,
        organization_id: scoped.organization_id,
        operator_id: scoped.operator_id,
        operator_type: scoped.operator_type,
        operator_name,
    }
}

impl From<DataCenterOverview> for DataCenterOverviewResponse {
    fn from(overview: DataCenterOverview) -> Self {
        Self {
            sources: overview.sources,
            tables: overview.tables,
            today_instances: overview.today_instances,
            pending_exports: overview.pending_exports,
            success_rate: overview.success_rate,
        }
    }
}

impl From<DataCenterSourceItem> for DataCenterSourceResponse {
    fn from(item: DataCenterSourceItem) -> Self {
        Self {
            id: item.id,
            name: item.name,
            kind: item.kind,
            health: item.health.as_str().to_owned(),
            table_count: item.table_count,
            last_tested_at: item.last_tested_at,
        }
    }
}

impl From<DataCenterTableItem> for DataCenterTableResponse {
    fn from(item: DataCenterTableItem) -> Self {
        Self {
            id: item.id,
            name: item.name,
            kind: item.kind.as_str().to_owned(),
            row_count: item.row_count,
            column_count: item.column_count,
            owner: item.owner,
            updated_at: item.updated_at,
        }
    }
}

impl From<DataCenterExportItem> for DataCenterExportResponse {
    fn from(item: DataCenterExportItem) -> Self {
        Self {
            id: item.id,
            dataset_name: item.dataset_name,
            status: item.status.as_str().to_owned(),
            row_count: item.row_count,
            requested_by: item.requested_by,
            expires_at: item.expires_at,
        }
    }
}

impl From<DataCenterAuditItem> for DataCenterAuditResponse {
    fn from(item: DataCenterAuditItem) -> Self {
        Self {
            id: item.id,
            actor: item.actor,
            action: item.action.as_str().to_owned(),
            object: item.object,
            row_count: item.row_count,
            result: item.result.as_str().to_owned(),
            at: item.at,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_list_page_window_rejects_oversized_page_and_control_characters() {
        assert!(parse_list_page_window(DataCenterListQuery {
            page: Some(1),
            page_size: Some(MAX_LIST_PAGE_SIZE + 1),
            q: None,
        })
        .is_err());
        assert!(parse_list_page_window(DataCenterListQuery {
            page: Some(0),
            page_size: None,
            q: None,
        })
        .is_err());
        assert!(parse_list_page_window(DataCenterListQuery {
            page: None,
            page_size: None,
            q: Some("bad\u{1}text".to_owned()),
        })
        .is_err());
        let window = parse_list_page_window(DataCenterListQuery::default()).expect("default window");
        assert_eq!(1, window.page_no);
        assert_eq!(20, window.page_size);
    }

    #[test]
    fn parse_list_page_window_computes_bounded_store_offset() {
        let window = parse_list_page_window(DataCenterListQuery {
            page: Some(3),
            page_size: Some(20),
            q: Some(" Warehouse ".to_owned()),
        })
        .expect("valid window");
        assert_eq!(40, window.offset);
        assert_eq!(20, window.page_size);
        assert_eq!(Some("Warehouse".to_owned()), window.search);

        let huge = parse_list_page_window(DataCenterListQuery {
            page: Some(i32::MAX as i64),
            page_size: Some(200),
            q: None,
        })
        .expect("largest valid page still validates");
        assert_eq!((i32::MAX as i64 - 1) * 200, huge.offset);
    }
}
