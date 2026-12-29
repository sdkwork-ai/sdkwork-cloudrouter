pub mod common;

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

use axum::body::Body;
use axum::http::StatusCode;
use sdkwork_cloudrouter_router_service::api::app_usage_logs_router_with_read_store;
use sdkwork_cloudrouter_router_service::domain::DomainError;
use sdkwork_cloudrouter_router_service::ports::{
    UsageAttributionView, UsageLogItem, UsageLogsPage, UsageLogsQuery, UsageLogsReadFuture,
    UsageLogsReadStore, UsageLogsSubject,
};
use serde_json::Value;
use tower::ServiceExt;

struct UsageStore {
    page: UsageLogsPage,
    fail: bool,
    calls: Arc<AtomicUsize>,
}

impl UsageLogsReadStore for UsageStore {
    fn load_usage_logs<'a>(
        &'a self,
        _query: UsageLogsQuery,
        _subject: Option<UsageLogsSubject>,
        _locale: Option<&'a str>,
    ) -> UsageLogsReadFuture<'a> {
        self.calls.fetch_add(1, Ordering::SeqCst);
        Box::pin(async move {
            if self.fail {
                Err(DomainError::new("database-host-secret".to_owned()))
            } else {
                Ok(self.page.clone())
            }
        })
    }
}

async fn request(page: UsageLogsPage, fail: bool) -> (StatusCode, Value) {
    let router = app_usage_logs_router_with_read_store(Arc::new(UsageStore {
        page,
        fail,
        calls: Arc::new(AtomicUsize::new(0)),
    }));
    let response = router
        .oneshot(common::web_framework_app_request(
            "GET",
            "/app/v3/api/ai/usage/logs?page_size=20",
            Body::empty(),
            "100001",
            Some("30002"),
            "40003",
        ))
        .await
        .unwrap();
    let status = response.status();
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    (status, serde_json::from_slice(&body).unwrap())
}

fn resolved_log() -> UsageLogItem {
    UsageLogItem {
        id: "trace-1".to_owned(),
        gateway_request_id: "request-1".to_owned(),
        status: "success".to_owned(),
        membership_subscription_id: Some("membership-subscription-1".to_owned()),
        membership_seat_assignment_id: Some("membership-seat-1".to_owned()),
        membership_seat_no: Some("3".to_owned()),
        membership_subscription_status: Some("active".to_owned()),
        organization_member_id: Some("org-member-1".to_owned()),
        attribution: UsageAttributionView {
            user_id: Some("40003".to_owned()),
            authorization_organization_id: Some("30002".to_owned()),
            billing_organization_id: Some("50004".to_owned()),
            membership_subscription_id: Some("membership-subscription-1".to_owned()),
            membership_seat_assignment_id: Some("membership-seat-1".to_owned()),
            membership_seat_no: Some("3".to_owned()),
            membership_subscription_status: Some("active".to_owned()),
            organization_member_id: Some("org-member-1".to_owned()),
            seat_id: Some("seat-1".to_owned()),
            status: "resolved".to_owned(),
            seat_status: "resolved".to_owned(),
            resolved_at_epoch_millis: Some("2000".to_owned()),
            ..Default::default()
        },
        ..Default::default()
    }
}

#[tokio::test]
async fn usage_logs_expose_immutable_seat_and_commerce_attribution() {
    let (status, payload) = request(
        UsageLogsPage {
            logs: vec![resolved_log()],
            has_more: false,
            ..Default::default()
        },
        false,
    )
    .await;
    assert_eq!(StatusCode::OK, status);
    assert_eq!(0, payload["code"].as_i64().unwrap());
    let attribution = &payload["data"]["items"][0]["attribution"];
    assert_eq!("40003", attribution["userId"]);
    assert_eq!("30002", attribution["authorizationOrganizationId"]);
    assert_eq!("50004", attribution["billingOrganizationId"]);
    assert_eq!("seat-1", attribution["seatId"]);
    assert_eq!("resolved", attribution["seatStatus"]);
    assert_eq!(
        "membership-subscription-1",
        attribution["membershipSubscriptionId"]
    );
    assert_eq!("membership-seat-1", attribution["membershipSeatAssignmentId"]);
    assert_eq!("3", attribution["membershipSeatNo"]);
    assert_eq!("active", attribution["membershipSubscriptionStatus"]);
    assert_eq!(
        "membership-seat-1",
        payload["data"]["items"][0]["membershipSeatAssignmentId"]
    );
    assert_eq!("3", payload["data"]["items"][0]["membershipSeatNo"]);
    assert_eq!(
        "org-member-1",
        payload["data"]["items"][0]["organizationMemberId"]
    );
    assert_eq!(
        "org-member-1",
        payload["data"]["items"][0]["attribution"]["organizationMemberId"]
    );
}

#[tokio::test]
async fn usage_logs_render_empty_and_legacy_unresolved_states() {
    let (status, payload) = request(UsageLogsPage::default(), false).await;
    assert_eq!(StatusCode::OK, status);
    assert_eq!(0, payload["data"]["items"].as_array().unwrap().len());

    let (status, payload) = request(
        UsageLogsPage {
            logs: vec![UsageLogItem {
                id: "legacy-1".to_owned(),
                ..Default::default()
            }],
            ..Default::default()
        },
        false,
    )
    .await;
    assert_eq!(StatusCode::OK, status);
    assert_eq!(
        "legacy_unresolved",
        payload["data"]["items"][0]["attribution"]["status"]
    );
    assert!(payload["data"]["items"][0]["attribution"]["seatId"].is_null());
}

#[tokio::test]
async fn usage_logs_return_redacted_retryable_error() {
    let (status, payload) = request(UsageLogsPage::default(), true).await;
    assert_eq!(StatusCode::INTERNAL_SERVER_ERROR, status);
    assert_eq!(50001, payload["code"].as_i64().unwrap());
    assert!(!payload.to_string().contains("database-host-secret"));
}

#[tokio::test]
async fn usage_logs_reject_invalid_page_size_before_store_access() {
    let calls = Arc::new(AtomicUsize::new(0));
    let router = app_usage_logs_router_with_read_store(Arc::new(UsageStore {
        page: UsageLogsPage::default(),
        fail: true,
        calls: calls.clone(),
    }));
    let response = router
        .oneshot(common::web_framework_app_request(
            "GET",
            "/app/v3/api/ai/usage/logs?page_size=201",
            Body::empty(),
            "100001",
            Some("30002"),
            "40003",
        ))
        .await
        .unwrap();
    assert_eq!(StatusCode::BAD_REQUEST, response.status());
    assert_eq!(0, calls.load(Ordering::SeqCst));
}

struct CapturingUsageStore {
    captured: Arc<std::sync::Mutex<Option<UsageLogsQuery>>>,
}

impl UsageLogsReadStore for CapturingUsageStore {
    fn load_usage_logs<'a>(
        &'a self,
        query: UsageLogsQuery,
        _subject: Option<UsageLogsSubject>,
        _locale: Option<&'a str>,
    ) -> UsageLogsReadFuture<'a> {
        *self.captured.lock().unwrap() = Some(query);
        Box::pin(async move { Ok(UsageLogsPage::default()) })
    }
}

#[tokio::test]
async fn usage_logs_forward_membership_seat_assignment_filter() {
    let captured = Arc::new(std::sync::Mutex::new(None));
    let router = app_usage_logs_router_with_read_store(Arc::new(CapturingUsageStore {
        captured: captured.clone(),
    }));
    let response = router
        .oneshot(common::web_framework_app_request(
            "GET",
            "/app/v3/api/ai/usage/logs?page_size=20&membership_seat_assignment_id=%20membership-seat-1%20&organization_member_id=%20org-member-1%20",
            Body::empty(),
            "100001",
            Some("30002"),
            "40003",
        ))
        .await
        .unwrap();
    assert_eq!(StatusCode::OK, response.status());
    let query = captured.lock().unwrap().take().expect("store query");
    assert_eq!(
        Some("membership-seat-1".to_owned()),
        query.membership_seat_assignment_id
    );
    assert_eq!(
        Some("org-member-1".to_owned()),
        query.organization_member_id
    );
}

#[tokio::test]
async fn usage_logs_reject_overlong_membership_seat_filter_before_store_access() {
    let calls = Arc::new(AtomicUsize::new(0));
    let router = app_usage_logs_router_with_read_store(Arc::new(UsageStore {
        page: UsageLogsPage::default(),
        fail: false,
        calls: calls.clone(),
    }));
    let seat_id = "s".repeat(65);
    let response = router
        .oneshot(common::web_framework_app_request(
            "GET",
            &format!("/app/v3/api/ai/usage/logs?page_size=20&membership_seat_assignment_id={seat_id}"),
            Body::empty(),
            "100001",
            Some("30002"),
            "40003",
        ))
        .await
        .unwrap();
    assert_eq!(StatusCode::BAD_REQUEST, response.status());
    assert_eq!(0, calls.load(Ordering::SeqCst));
}
