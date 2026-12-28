use std::sync::Arc;

use axum::extract::{Extension, State};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::Router;
use sdkwork_web_core::WebRequestContext;

use crate::api::response::{json_success_response, problem_from_wire_code_for_context};
use crate::ports::{AdminDashboardQuery, AdminDashboardReadStore};

#[derive(Clone)]
struct AdminDashboardState {
    read_store: Arc<dyn AdminDashboardReadStore + Send + Sync>,
}

pub fn admin_dashboard_router_with_read_store(
    read_store: Arc<dyn AdminDashboardReadStore + Send + Sync>,
) -> Router {
    Router::new()
        .route(
            "/backend/v3/api/system/dashboard/admin/overview",
            get(fetch_admin_dashboard_overview),
        )
        .with_state(AdminDashboardState { read_store })
}

async fn fetch_admin_dashboard_overview(
    State(state): State<AdminDashboardState>,
    scoped: crate::api::admin_sql_subject::SqlScopedAdminSubject,
    request_context: Option<Extension<WebRequestContext>>,
) -> Response {
    let context = request_context.map(|Extension(context)| context);
    let query = AdminDashboardQuery {
        subject: scoped.into(),
    };

    match state.read_store.load_dashboard(query).await {
        Ok(snapshot) => json_success_response(context.as_ref(), snapshot),
        Err(error) => {
            tracing::error!(
                operation_id = "dashboard.admin.overview.retrieve",
                %error,
                "admin dashboard read model load failed"
            );
            problem_from_wire_code_for_context(
                context.as_ref(),
                "5000",
                "admin dashboard read model is unavailable",
            )
            .into_response()
        }
    }
}
