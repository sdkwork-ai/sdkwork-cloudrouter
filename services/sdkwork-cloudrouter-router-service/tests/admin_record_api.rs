pub mod common;
use std::collections::BTreeSet;
use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use sdkwork_cloudrouter_router_service::ports::{
    AdminRecordCursor, AdminRecordListPage, AdminRecordLogItem, AdminRecordReadFuture,
    AdminRecordStore, AdminRecordSummary, AdminRecordSummaryBatchQuery, AdminRecordSummaryQuery,
    ListAdminRecordLogsQuery, UsageAttributionView,
};
use serde_json::Value;
use tower::ServiceExt;

#[tokio::test]
async fn admin_record_route_lists_logs_and_normalizes_filters() {
    let store = Arc::new(TestAdminRecordStore::default());
    let router =
        sdkwork_cloudrouter_router_service::api::admin_record_router_with_store(store.clone());

    let payload = request_json(
        router,
        signed_request(
            "GET",
            "/backend/v3/api/system/records?user=%20owner@example.com%20&token=Production&model=gpt-4o-mini&seat_id=seat-1&enterprise_order_id=enterprise-order-1&membership_seat_assignment_id=membership-seat-1&organization_member_id=org-member-1&page_size=50&cursor=eyJzdGFydGVkX2F0X21pY3JvcyI6MTc2MjAwMDAwMDAwMDAwMCwiaWQiOjQyfQ",
        ),
    )
    .await;

    assert_eq!(0, payload["code"].as_i64().unwrap());
    assert_eq!("cursor", payload["data"]["pageInfo"]["mode"]);
    assert_eq!(50, payload["data"]["pageInfo"]["pageSize"]);
    assert_eq!(true, payload["data"]["pageInfo"]["hasMore"]);
    assert!(
        payload["data"]["pageInfo"]["nextCursor"]
            .as_str()
            .is_some_and(|cursor| !cursor.is_empty()),
        "cursor mode must return the opaque next cursor"
    );
    assert_eq!("trace-100", payload["data"]["items"][0]["id"]);
    assert_eq!("owner@example.com", payload["data"]["items"][0]["user"]);
    assert_eq!(
        "30003",
        payload["data"]["items"][0]["attribution"]["authorizationOrganizationId"]
    );
    assert_eq!(
        "50005",
        payload["data"]["items"][0]["attribution"]["billingOrganizationId"]
    );
    assert_eq!(
        "seat-1",
        payload["data"]["items"][0]["attribution"]["seatId"]
    );
    assert_eq!(
        "enterprise-order-1",
        payload["data"]["items"][0]["attribution"]["enterpriseOrderId"]
    );
    assert_eq!(
        "membership-seat-1",
        payload["data"]["items"][0]["attribution"]["membershipSeatAssignmentId"]
    );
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
    assert_eq!(
        "req-admin-record-1",
        payload["data"]["items"][0]["gatewayRequestId"]
    );
    assert_eq!("2026-04-29 09:30:00", payload["data"]["items"][0]["time"]);
    assert_eq!("Production", payload["data"]["items"][0]["tokenName"]);
    assert_eq!("standard-group", payload["data"]["items"][0]["group"]);
    assert_eq!("text", payload["data"]["items"][0]["type"]);
    assert_eq!("gpt-4o-mini", payload["data"]["items"][0]["model"]);
    assert_eq!(
        "gpt-4o-mini-2026-05-13",
        payload["data"]["items"][0]["providerNativeModel"]
    );
    assert_eq!(
        "openai/gpt-4o-mini",
        payload["data"]["items"][0]["requestedModelCatalogKey"]
    );
    assert_eq!("success", payload["data"]["items"][0]["status"]);
    assert_eq!(200, payload["data"]["items"][0]["httpStatus"]);
    assert_eq!("POST", payload["data"]["items"][0]["httpMethod"]);
    assert_eq!("", payload["data"]["items"][0]["errorCode"]);
    assert_eq!("", payload["data"]["items"][0]["errorType"]);
    assert_eq!("", payload["data"]["items"][0]["errorMessage"]);
    assert_eq!("842ms", payload["data"]["items"][0]["totalTime"]);
    assert_eq!("120ms", payload["data"]["items"][0]["ttft"]);
    assert_eq!(true, payload["data"]["items"][0]["isStream"]);
    assert_eq!("1200", payload["data"]["items"][0]["inputTokens"]);
    assert_eq!("128", payload["data"]["items"][0]["cacheReadTokens"]);
    assert_eq!("300", payload["data"]["items"][0]["outputTokens"]);
    assert_eq!("0.012300", payload["data"]["items"][0]["cost"]);
    assert_eq!("1.200000", payload["data"]["items"][0]["multiplier"]);
    assert_eq!("0.150000", payload["data"]["items"][0]["baseInputPrice"]);
    assert_eq!("0.600000", payload["data"]["items"][0]["baseOutputPrice"]);
    assert_eq!("0.030000", payload["data"]["items"][0]["cacheReadPrice"]);
    assert_eq!("1000000.000000", payload["data"]["items"][0]["unitSize"]);
    assert_eq!("/v1/chat/completions", payload["data"]["items"][0]["path"]);
    assert_eq!("medium", payload["data"]["items"][0]["reasoningEffort"]);
    assert_eq!("203.0.113.***", payload["data"]["items"][0]["ip"]);
    assert_eq!(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0",
        payload["data"]["items"][0]["userAgent"]
    );

    let captured = store.captured.lock().unwrap();
    let query = captured.as_ref().expect("store should be called");
    assert_eq!(100001, query.subject.tenant_id);
    assert_eq!(0, query.subject.organization_id);
    assert_eq!(30, query.subject.operator_id);
    assert_eq!(50, query.page_size);
    assert_eq!(
        Some(AdminRecordCursor {
            started_at_micros: 1_762_000_000_000_000,
            id: 42,
        }),
        query.cursor
    );
    assert_eq!(Some("owner@example.com".to_owned()), query.user);
    assert_eq!(Some("Production".to_owned()), query.token);
    assert_eq!(Some("gpt-4o-mini".to_owned()), query.model);
    assert_eq!(Some("seat-1".to_owned()), query.seat_id);
    assert_eq!(
        Some("enterprise-order-1".to_owned()),
        query.enterprise_order_id
    );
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
async fn admin_record_route_rejects_offset_parameters_in_cursor_mode() {
    let store = Arc::new(TestAdminRecordStore::default());
    let router =
        sdkwork_cloudrouter_router_service::api::admin_record_router_with_store(store.clone());

    let response = router
        .oneshot(signed_request(
            "GET",
            "/backend/v3/api/system/records?page=2&page_size=50",
        ))
        .await
        .unwrap();

    assert_eq!(StatusCode::BAD_REQUEST, response.status());
    let payload = json_payload(response).await;
    assert_eq!(40001, payload["code"].as_i64().unwrap());
    assert!(store.captured.lock().unwrap().is_none());
}

#[tokio::test]
async fn admin_record_route_rejects_a_malformed_cursor_without_calling_store() {
    let store = Arc::new(TestAdminRecordStore::default());
    let router =
        sdkwork_cloudrouter_router_service::api::admin_record_router_with_store(store.clone());

    let response = router
        .oneshot(signed_request(
            "GET",
            "/backend/v3/api/system/records?cursor=not-a-cursor",
        ))
        .await
        .unwrap();

    assert_eq!(StatusCode::BAD_REQUEST, response.status());
    let payload = json_payload(response).await;
    assert_eq!(40001, payload["code"].as_i64().unwrap());
    assert!(store.captured.lock().unwrap().is_none());
}

#[tokio::test]
async fn admin_record_route_rejects_missing_trusted_subject() {
    let router = sdkwork_cloudrouter_router_service::api::admin_record_router_with_store(Arc::new(
        TestAdminRecordStore::default(),
    ));

    let response = router
        .oneshot(
            Request::builder()
                .method("GET")
                .uri("/backend/v3/api/system/records")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::UNAUTHORIZED, response.status());
    let payload = json_payload(response).await;
    assert_eq!(40101, payload["code"].as_i64().unwrap());
}

#[tokio::test]
async fn admin_record_route_rejects_invalid_filter_without_calling_store() {
    let store = Arc::new(TestAdminRecordStore::default());
    let router =
        sdkwork_cloudrouter_router_service::api::admin_record_router_with_store(store.clone());

    let response = router
        .oneshot(signed_request(
            "GET",
            "/backend/v3/api/system/records?user=owner@example.com&token=Production&model=bad%01model",
        ))
        .await
        .unwrap();

    assert_eq!(StatusCode::BAD_REQUEST, response.status());
    let payload = json_payload(response).await;
    assert_eq!(40001, payload["code"].as_i64().unwrap());
    assert!(payload["detail"]
        .as_str()
        .unwrap()
        .contains("model must be visible ASCII"));
    assert!(store.captured.lock().unwrap().is_none());
}

#[tokio::test]
async fn admin_record_summary_requires_seat_and_returns_complete_totals() {
    let store = Arc::new(TestAdminRecordStore::default());
    let router =
        sdkwork_cloudrouter_router_service::api::admin_record_router_with_store(store.clone());

    let missing = router
        .clone()
        .oneshot(signed_request(
            "GET",
            "/backend/v3/api/system/records/summary",
        ))
        .await
        .unwrap();
    assert_eq!(StatusCode::BAD_REQUEST, missing.status());
    assert!(store.captured_summary.lock().unwrap().is_none());

    let payload = request_json(
        router.clone(),
        signed_request(
            "GET",
            "/backend/v3/api/system/records/summary?seat_id=seat-1&enterprise_order_id=enterprise-order-1&user=owner@example.com",
        ),
    )
    .await;
    assert_eq!("2", payload["data"]["requestCount"]);
    assert_eq!("1", payload["data"]["resolvedSeatRequestCount"]);
    assert_eq!("1", payload["data"]["unresolvedSeatRequestCount"]);
    assert_eq!("1628", payload["data"]["totalTokens"]);
    assert_eq!("0.024600", payload["data"]["costs"][0]["amount"]);
    let captured = store.captured_summary.lock().unwrap();
    let query = captured.as_ref().expect("summary store should be called");
    assert_eq!(Some("seat-1".to_owned()), query.seat_id);
    assert_eq!(
        Some("enterprise-order-1".to_owned()),
        query.enterprise_order_id
    );
    assert_eq!(Some("owner@example.com".to_owned()), query.user);
    assert_eq!(None, query.membership_seat_assignment_id);
    assert_eq!(None, query.organization_member_id);
    drop(captured);

    let membership_payload = request_json(
        router,
        signed_request(
            "GET",
            "/backend/v3/api/system/records/summary?membership_seat_assignment_id=membership-seat-1&enterprise_order_id=enterprise-order-1&organization_member_id=org-member-1",
        ),
    )
    .await;
    assert_eq!("membership-seat-1", membership_payload["data"]["seatId"]);
    let captured = store.captured_summary.lock().unwrap();
    let query = captured.as_ref().expect("summary store should be called");
    assert_eq!(None, query.seat_id);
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
async fn admin_record_summaries_batch_requires_ids_and_returns_every_requested_seat() {
    let store = Arc::new(TestAdminRecordStore::default());
    let router =
        sdkwork_cloudrouter_router_service::api::admin_record_router_with_store(store.clone());

    let missing = router
        .clone()
        .oneshot(signed_request(
            "GET",
            "/backend/v3/api/system/records/summaries",
        ))
        .await
        .unwrap();
    assert_eq!(StatusCode::BAD_REQUEST, missing.status());
    assert!(store.captured_summary_batch.lock().unwrap().is_none());

    let too_many = (0..101)
        .map(|index| format!("membership-seat-{index}"))
        .collect::<Vec<_>>()
        .join(",");
    let over_bound = router
        .clone()
        .oneshot(signed_request(
            "GET",
            &format!("/backend/v3/api/system/records/summaries?membership_seat_assignment_ids={too_many}"),
        ))
        .await
        .unwrap();
    assert_eq!(StatusCode::BAD_REQUEST, over_bound.status());
    assert!(store.captured_summary_batch.lock().unwrap().is_none());

    let payload = request_json(
        router.clone(),
        signed_request(
            "GET",
            "/backend/v3/api/system/records/summaries?membership_seat_assignment_ids=membership-seat-1,%20membership-seat-2,membership-seat-1&enterprise_order_id=enterprise-order-1",
        ),
    )
    .await;
    let items = payload["data"]["items"].as_array().expect("items array");
    assert_eq!(2, items.len());
    assert_eq!("membership-seat-1", items[0]["seatId"]);
    assert_eq!("membership-seat-2", items[1]["seatId"]);
    assert_eq!("offset", payload["data"]["pageInfo"]["mode"]);
    assert_eq!(
        2,
        payload["data"]["pageInfo"]["totalItems"]
            .as_str()
            .unwrap()
            .parse::<i64>()
            .unwrap()
    );

    let captured = store.captured_summary_batch.lock().unwrap();
    let query = captured
        .as_ref()
        .expect("batch summary store should be called");
    assert_eq!(
        vec![
            "membership-seat-1".to_owned(),
            "membership-seat-2".to_owned()
        ],
        query.membership_seat_assignment_ids
    );
    assert_eq!(
        Some("enterprise-order-1".to_owned()),
        query.enterprise_order_id
    );
}

const BACKEND_API_AUTHORITY: &str =
    include_str!("../../../apis/backend-api/cloudrouter/cloudrouter-backend-api.openapi.json");
const ADMIN_RECORD_HANDLER: &str = include_str!("../src/api/admin_record.rs");

fn declared_properties(schemas: &Value, schema_name: &str) -> BTreeSet<String> {
    schemas[schema_name]["properties"]
        .as_object()
        .unwrap_or_else(|| panic!("{schema_name} must declare properties"))
        .keys()
        .cloned()
        .collect()
}

fn serialized_properties<T: serde::Serialize>(value: &T) -> BTreeSet<String> {
    serde_json::to_value(value)
        .expect("response DTO serializes")
        .as_object()
        .expect("response DTO serializes to an object")
        .keys()
        .cloned()
        .collect()
}

#[test]
fn admin_record_log_item_contract_matches_the_rust_response_dto_field_set() {
    let document: Value = serde_json::from_str(BACKEND_API_AUTHORITY)
        .expect("published backend OpenAPI authority parses");
    let schemas = &document["components"]["schemas"];

    let declared = declared_properties(schemas, "AdminRecordLogItem");
    let serialized = serialized_properties(&AdminRecordLogItem::default());
    assert_eq!(
        declared, serialized,
        "AdminRecordLogItem must declare exactly the fields the Rust response DTO serializes"
    );

    let attribution = &schemas["AdminRecordLogItem"]["properties"]["attribution"];
    let attribution_ref = attribution
        .get("allOf")
        .and_then(|all_of| all_of.get(0))
        .and_then(|branch| branch.get("$ref"))
        .or_else(|| attribution.get("$ref"))
        .and_then(Value::as_str);
    assert_eq!(
        Some("#/components/schemas/UsageAttributionView"),
        attribution_ref,
        "attribution must reference the shared UsageAttributionView schema"
    );

    let declared_view = declared_properties(schemas, "UsageAttributionView");
    let serialized_view = serialized_properties(&UsageAttributionView::default());
    assert_eq!(
        declared_view, serialized_view,
        "UsageAttributionView must declare exactly the fields the Rust attribution DTO serializes"
    );

    let required: BTreeSet<&str> = schemas["AdminRecordLogItem"]["required"]
        .as_array()
        .expect("AdminRecordLogItem must declare required fields")
        .iter()
        .filter_map(Value::as_str)
        .collect();
    for field in ["gatewayRequestId", "pointsPerUnit", "attribution"] {
        assert!(
            required.contains(field),
            "AdminRecordLogItem must require {field} because the server always returns it"
        );
    }
}

#[test]
fn admin_record_attribution_query_parameters_are_capped_at_the_handler_length() {
    let document: Value = serde_json::from_str(BACKEND_API_AUTHORITY)
        .expect("published backend OpenAPI authority parses");
    assert!(
        ADMIN_RECORD_HANDLER.contains("const MAX_ATTRIBUTION_FILTER_LEN: usize = 64;"),
        "the admin record handler must cap seat and enterprise order filters at 64 characters"
    );
    for path in [
        "/backend/v3/api/system/records",
        "/backend/v3/api/system/records/summary",
    ] {
        let parameters = document["paths"][path]["get"]["parameters"]
            .as_array()
            .unwrap_or_else(|| panic!("{path} must declare query parameters"));
        for name in ["seat_id", "enterprise_order_id"] {
            let parameter = parameters
                .iter()
                .find(|parameter| parameter["name"] == name)
                .unwrap_or_else(|| panic!("{path} must declare {name}"));
            assert_eq!(
                64,
                parameter["schema"]["maxLength"].as_u64().unwrap_or(0),
                "{path} {name} maxLength must match the handler and database cap"
            );
        }
    }
}

fn signed_request(method: &str, path: &str) -> Request<Body> {
    common::web_framework_backend_request(method, path, Body::empty(), "100001", Some("0"), "30")
}

async fn request_json(router: axum::Router, request: Request<Body>) -> Value {
    let response = router.oneshot(request).await.unwrap();
    assert_eq!(StatusCode::OK, response.status());
    json_payload(response).await
}

async fn json_payload(response: axum::response::Response) -> Value {
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    serde_json::from_slice(&body).unwrap()
}

#[derive(Default)]
struct TestAdminRecordStore {
    captured: Mutex<Option<ListAdminRecordLogsQuery>>,
    captured_summary: Mutex<Option<AdminRecordSummaryQuery>>,
    captured_summary_batch: Mutex<Option<AdminRecordSummaryBatchQuery>>,
}

impl AdminRecordStore for TestAdminRecordStore {
    fn list_logs<'a>(
        &'a self,
        query: ListAdminRecordLogsQuery,
    ) -> AdminRecordReadFuture<'a, AdminRecordListPage> {
        Box::pin(async move {
            *self.captured.lock().unwrap() = Some(query.clone());
            Ok(AdminRecordListPage {
                items: vec![AdminRecordLogItem {
                    id: "trace-100".to_owned(),
                    user: "owner@example.com".to_owned(),
                    gateway_request_id: "req-admin-record-1".to_owned(),
                    time: "2026-04-29 09:30:00".to_owned(),
                    token_name: "Production".to_owned(),
                    group: "standard-group".to_owned(),
                    log_type: "text".to_owned(),
                    model: "gpt-4o-mini".to_owned(),
                    provider_native_model: "gpt-4o-mini-2026-05-13".to_owned(),
                    requested_model_catalog_key: "openai/gpt-4o-mini".to_owned(),
                    region_code: "global".to_owned(),
                    status: "success".to_owned(),
                    http_status: 200,
                    http_method: "POST".to_owned(),
                    error_code: String::new(),
                    error_type: String::new(),
                    error_message: String::new(),
                    total_time: "842ms".to_owned(),
                    ttft: "120ms".to_owned(),
                    is_stream: true,
                    input_tokens: 1200,
                    cache_read_tokens: 128,
                    output_tokens: 300,
                    cost: "0.012300".to_owned(),
                    currency: "USD".to_owned(),
                    points: "0".to_owned(),
                    original_currency_amount: "0.012300".to_owned(),
                    original_currency_code: "USD".to_owned(),
                    multiplier: "1.200000".to_owned(),
                    base_input_price: "0.150000".to_owned(),
                    base_output_price: "0.600000".to_owned(),
                    cache_read_price: "0.030000".to_owned(),
                    unit_size: "1000000.000000".to_owned(),
                    points_per_unit: "70.000000".to_owned(),
                    path: "/v1/chat/completions".to_owned(),
                    reasoning_effort: "medium".to_owned(),
                    ip: "203.0.113.***".to_owned(),
                    user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0"
                        .to_owned(),
                    membership_subscription_id: Some("membership-subscription-1".to_owned()),
                    membership_seat_assignment_id: Some("membership-seat-1".to_owned()),
                    membership_seat_no: Some("3".to_owned()),
                    membership_subscription_status: Some("active".to_owned()),
                    organization_member_id: Some("org-member-1".to_owned()),
                    attribution: UsageAttributionView {
                        tenant_id: Some("10001".to_owned()),
                        user_id: Some("20002".to_owned()),
                        authorization_organization_id: Some("30003".to_owned()),
                        billing_organization_id: Some("50005".to_owned()),
                        membership_subscription_id: Some("membership-subscription-1".to_owned()),
                        membership_seat_assignment_id: Some("membership-seat-1".to_owned()),
                        membership_seat_no: Some("3".to_owned()),
                        membership_subscription_status: Some("active".to_owned()),
                        organization_member_id: Some("org-member-1".to_owned()),
                        application_id: Some("deploy-app-1".to_owned()),
                        enterprise_order_id: Some("enterprise-order-1".to_owned()),
                        enterprise_order_no: Some("EO-1".to_owned()),
                        seat_id: Some("seat-1".to_owned()),
                        seat_name_snapshot: Some("Design".to_owned()),
                        seat_assigned_at_epoch_millis: Some("1000".to_owned()),
                        seat_allocation_method: Some("manual".to_owned()),
                        status: "resolved".to_owned(),
                        seat_status: "resolved".to_owned(),
                        resolved_at_epoch_millis: Some("2000".to_owned()),
                        ..UsageAttributionView::default()
                    },
                }],
                page_size: query.page_size,
                has_more: true,
                next_cursor: Some(AdminRecordCursor {
                    started_at_micros: 1_762_000_000_000_000,
                    id: 100,
                }),
            })
        })
    }

    fn summarize_logs<'a>(
        &'a self,
        query: AdminRecordSummaryQuery,
    ) -> AdminRecordReadFuture<'a, AdminRecordSummary> {
        Box::pin(async move {
            *self.captured_summary.lock().unwrap() = Some(query.clone());
            Ok(AdminRecordSummary {
                seat_id: query
                    .seat_id
                    .or(query.membership_seat_assignment_id)
                    .unwrap_or_default(),
                enterprise_order_id: query.enterprise_order_id,
                request_count: 2,
                input_tokens: 1200,
                cache_read_tokens: 128,
                output_tokens: 300,
                total_tokens: 1628,
                points: "70.000000".to_owned(),
                costs: vec![
                    sdkwork_cloudrouter_router_service::ports::AdminRecordCurrencyAmount {
                        currency: "USD".to_owned(),
                        amount: "0.024600".to_owned(),
                    },
                ],
                first_request_at: Some("2026-04-29 09:30:00".to_owned()),
                last_request_at: Some("2026-04-29 09:31:00".to_owned()),
                resolved_seat_request_count: 1,
                unresolved_seat_request_count: 1,
            })
        })
    }

    fn summarize_membership_seats<'a>(
        &'a self,
        query: AdminRecordSummaryBatchQuery,
    ) -> AdminRecordReadFuture<'a, Vec<AdminRecordSummary>> {
        Box::pin(async move {
            let enterprise_order_id = query.enterprise_order_id.clone();
            *self.captured_summary_batch.lock().unwrap() = Some(query.clone());
            Ok(query
                .membership_seat_assignment_ids
                .into_iter()
                .map(|seat_id| AdminRecordSummary {
                    seat_id,
                    enterprise_order_id: enterprise_order_id.clone(),
                    request_count: 2,
                    input_tokens: 1200,
                    cache_read_tokens: 128,
                    output_tokens: 300,
                    total_tokens: 1628,
                    points: "70.000000".to_owned(),
                    costs: vec![
                        sdkwork_cloudrouter_router_service::ports::AdminRecordCurrencyAmount {
                            currency: "USD".to_owned(),
                            amount: "0.024600".to_owned(),
                        },
                    ],
                    first_request_at: Some("2026-04-29 09:30:00".to_owned()),
                    last_request_at: Some("2026-04-29 09:31:00".to_owned()),
                    resolved_seat_request_count: 1,
                    unresolved_seat_request_count: 1,
                })
                .collect())
        })
    }
}
