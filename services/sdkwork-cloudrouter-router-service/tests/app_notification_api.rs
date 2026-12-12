pub mod common;
use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use sdkwork_cloudrouter_router_service::domain::{DomainError, DomainResult};
use sdkwork_cloudrouter_router_service::ports::{
    AcknowledgeAppNotificationCommand, AppNotificationCursor, AppNotificationFuture,
    AppNotificationItem, AppNotificationItems, AppNotificationQuery, AppNotificationStore,
    AppNotificationSubject, MarkAppNotificationPopupSeenCommand,
};
use serde_json::Value;
use tower::ServiceExt;

#[tokio::test]
async fn app_notification_route_uses_notification_domain_and_store_contract() {
    let store = Arc::new(TestAppNotificationStore::new(vec![AppNotificationItem {
        id: "notification-1".to_owned(),
        app_id: "cloud-router".to_owned(),
        title: "Release notice".to_owned(),
        desc: "Release summary".to_owned(),
        content: "Release content".to_owned(),
        time: "2026-05-17 10:00:00".to_owned(),
        message_type: "info".to_owned(),
        read: false,
        show_as_popup: true,
        popup_seen: false,
        archived: false,
        action_url: Some("/console/releases".to_owned()),
    }]));
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store.clone());

    let response = router
        .oneshot(common::web_framework_backend_request(
            "GET",
            "/app/v3/api/notification/notifications?app_id=cloud-router&page_size=20",
            Body::empty(),
            "100001",
            Some("0"),
            "30",
        ))
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let payload = response_json(response).await;
    assert_eq!(0, payload["code"].as_i64().unwrap());
    assert_eq!("notification-1", payload["data"]["items"][0]["id"]);
    assert_eq!("cloud-router", payload["data"]["items"][0]["appId"]);
    assert_eq!(true, payload["data"]["items"][0]["showAsPopup"]);
    assert_eq!(false, payload["data"]["items"][0]["popupSeen"]);
    assert_eq!("cursor", payload["data"]["pageInfo"]["mode"]);
    assert_eq!(20, payload["data"]["pageInfo"]["pageSize"]);
    assert_eq!(false, payload["data"]["pageInfo"]["hasMore"]);

    let queries = store.queries.lock().unwrap();
    assert_eq!(
        vec![AppNotificationQuery {
            subject: AppNotificationSubject {
                tenant_id: 100001,
                organization_id: 0,
                user_id: 30,
            },
            app_id: "cloud-router".to_owned(),
            include_archived: false,
            cursor: None,
            page_size: 20,
        }],
        *queries
    );
}

#[tokio::test]
async fn app_notification_route_allows_console_reads_without_frontend_app_id() {
    let store = Arc::new(TestAppNotificationStore::new(vec![AppNotificationItem {
        id: "global-notification".to_owned(),
        app_id: "default".to_owned(),
        title: "Global notice".to_owned(),
        desc: "Global summary".to_owned(),
        content: "Global content".to_owned(),
        time: "2026-05-17 10:00:00".to_owned(),
        message_type: "info".to_owned(),
        read: false,
        show_as_popup: true,
        popup_seen: false,
        archived: false,
        action_url: None,
    }]));
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store.clone());

    let response = router
        .oneshot(common::web_framework_backend_request(
            "GET",
            "/app/v3/api/notification/notifications?page_size=20",
            Body::empty(),
            "100001",
            Some("0"),
            "30",
        ))
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let payload = response_json(response).await;
    assert_eq!(0, payload["code"].as_i64().unwrap());
    assert_eq!("global-notification", payload["data"]["items"][0]["id"]);
    assert_eq!("cursor", payload["data"]["pageInfo"]["mode"]);
    assert_eq!(20, payload["data"]["pageInfo"]["pageSize"]);
    assert_eq!(false, payload["data"]["pageInfo"]["hasMore"]);

    let queries = store.queries.lock().unwrap();
    assert_eq!(
        vec![AppNotificationQuery {
            subject: AppNotificationSubject {
                tenant_id: 100001,
                organization_id: 0,
                user_id: 30,
            },
            app_id: "default".to_owned(),
            include_archived: false,
            cursor: None,
            page_size: 20,
        }],
        *queries
    );
}

#[tokio::test]
async fn app_notification_commands_mark_popup_seen_for_trusted_subject() {
    let store = Arc::new(TestAppNotificationStore::new(Vec::new()));
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store.clone());

    let response = router
        .oneshot(common::web_framework_backend_request(
            "POST",
            "/app/v3/api/notification/notifications/notification-1/popup_seen?app_id=cloud-router",
            Body::empty(),
            "100001",
            Some("0"),
            "30",
        ))
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let payload = response_json(response).await;
    assert_eq!(0, payload["code"].as_i64().unwrap());
    assert_eq!(true, payload["data"]["updated"]);
    assert_eq!("popup_seen", payload["data"]["state"]);

    assert_eq!(
        vec![MarkAppNotificationPopupSeenCommand {
            subject: AppNotificationSubject {
                tenant_id: 100001,
                organization_id: 0,
                user_id: 30,
            },
            app_id: "cloud-router".to_owned(),
            notification_id: "notification-1".to_owned(),
        }],
        *store.popup_seen_commands.lock().unwrap()
    );
}

#[tokio::test]
async fn app_notification_rejects_noncanonical_popup_seen_route() {
    let store = Arc::new(TestAppNotificationStore::new(Vec::new()));
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store.clone());

    let response = router
        .oneshot(common::web_framework_backend_request(
            "POST",
            "/app/v3/api/notification/notifications/notification-1/popup-seen?app_id=cloud-router",
            Body::empty(),
            "100001",
            Some("0"),
            "30",
        ))
        .await
        .unwrap();

    assert_eq!(StatusCode::NOT_FOUND, response.status());
    assert!(
        store.popup_seen_commands.lock().unwrap().is_empty(),
        "noncanonical notification popup route must not write delivery state"
    );
}

#[tokio::test]
async fn app_notification_acknowledge_marks_read_and_popup_seen_for_trusted_subject() {
    let store = Arc::new(TestAppNotificationStore::new(Vec::new()));
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store.clone());

    let response = router
        .oneshot(common::web_framework_backend_request(
            "POST",
            "/app/v3/api/notification/notifications/notification-1/acknowledge?app_id=cloud-router",
            Body::empty(),
            "100001",
            Some("0"),
            "30",
        ))
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let payload = response_json(response).await;
    assert_eq!(0, payload["code"].as_i64().unwrap());
    assert_eq!(true, payload["data"]["updated"]);
    assert_eq!("acknowledged", payload["data"]["state"]);
    assert_eq!(
        vec![AcknowledgeAppNotificationCommand {
            subject: AppNotificationSubject {
                tenant_id: 100001,
                organization_id: 0,
                user_id: 30,
            },
            app_id: "cloud-router".to_owned(),
            notification_id: "notification-1".to_owned(),
        }],
        *store.acknowledge_commands.lock().unwrap()
    );
    assert!(
        store.popup_seen_commands.lock().unwrap().is_empty(),
        "acknowledge must be one semantic store command, not a frontend-driven popup write"
    );
}

#[tokio::test]
async fn app_notification_route_rejects_missing_subject_and_invalid_notification_id() {
    let store = Arc::new(TestAppNotificationStore::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store);

    let missing_subject_response = router
        .clone()
        .oneshot(
            Request::builder()
                .method("GET")
                .uri("/app/v3/api/notification/notifications")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(StatusCode::UNAUTHORIZED, missing_subject_response.status());

    let invalid_id_response = router
        .oneshot(common::web_framework_backend_request(
            "POST",
            "/app/v3/api/notification/notifications/bad%2Fid/acknowledge",
            Body::empty(),
            "100001",
            Some("0"),
            "30",
        ))
        .await
        .unwrap();
    assert_eq!(StatusCode::BAD_REQUEST, invalid_id_response.status());
}

fn notification_item(id: &str) -> AppNotificationItem {
    AppNotificationItem {
        id: id.to_owned(),
        app_id: "cloud-router".to_owned(),
        title: "Notice".to_owned(),
        desc: "Summary".to_owned(),
        content: "Body".to_owned(),
        time: "2026-05-17 10:00:00".to_owned(),
        message_type: "info".to_owned(),
        read: false,
        show_as_popup: false,
        popup_seen: false,
        archived: false,
        action_url: None,
    }
}

fn five_item_store() -> Arc<TestAppNotificationStore> {
    Arc::new(TestAppNotificationStore::new(
        (1..=5)
            .map(|number| notification_item(&format!("item-{number}")))
            .collect(),
    ))
}

async fn get_notifications(router: &axum::Router, uri: &str) -> (StatusCode, Value) {
    let response = router
        .clone()
        .oneshot(common::web_framework_backend_request(
            "GET",
            uri,
            Body::empty(),
            "100001",
            Some("0"),
            "30",
        ))
        .await
        .unwrap();
    let status = response.status();
    (status, response_json(response).await)
}

fn item_ids(payload: &Value) -> Vec<&str> {
    payload["data"]["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["id"].as_str().unwrap())
        .collect()
}

#[tokio::test]
async fn app_notification_route_accepts_legacy_page_one_without_cursor() {
    // Deployed offset-era clients (BirdCoder <= 0.2.3) poll ?page=1 every
    // minute; page=1 without a cursor is the first cursor page.
    let store = five_item_store();
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store.clone());

    let (status, payload) = get_notifications(
        &router,
        "/app/v3/api/notification/notifications?page=1&page_size=2",
    )
    .await;

    assert_eq!(StatusCode::OK, status);
    assert_eq!(vec!["item-1", "item-2"], item_ids(&payload));
    assert_eq!("cursor", payload["data"]["pageInfo"]["mode"]);
    assert_eq!(true, payload["data"]["pageInfo"]["hasMore"]);
    let next_cursor = payload["data"]["pageInfo"]["nextCursor"].as_str().unwrap();
    assert!(!next_cursor.is_empty());
    let queries = store.queries.lock().unwrap();
    assert_eq!(1, queries.len());
    assert_eq!(None, queries[0].cursor);
}

#[tokio::test]
async fn app_notification_route_legacy_page_walks_keyset_pages() {
    let store = five_item_store();
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store.clone());

    let (status, payload) = get_notifications(
        &router,
        "/app/v3/api/notification/notifications?page=3&page_size=2",
    )
    .await;

    assert_eq!(StatusCode::OK, status);
    assert_eq!(vec!["item-5"], item_ids(&payload));
    assert_eq!(false, payload["data"]["pageInfo"]["hasMore"]);
    assert!(payload["data"]["pageInfo"]["nextCursor"].is_null());
    let queries = store.queries.lock().unwrap();
    assert_eq!(3, queries.len());
    assert_eq!(None, queries[0].cursor);
    assert!(queries[1].cursor.is_some());
    assert!(queries[2].cursor.is_some());
    assert!(queries.iter().all(|query| query.page_size == 2));
}

#[tokio::test]
async fn app_notification_route_legacy_page_past_end_returns_empty_page() {
    let store = five_item_store();
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store);

    let (status, payload) = get_notifications(
        &router,
        "/app/v3/api/notification/notifications?page=4&page_size=2",
    )
    .await;

    assert_eq!(StatusCode::OK, status);
    assert!(payload["data"]["items"].as_array().unwrap().is_empty());
    assert_eq!(false, payload["data"]["pageInfo"]["hasMore"]);
}

#[tokio::test]
async fn app_notification_route_rejects_page_combined_with_cursor() {
    let store = five_item_store();
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store);

    let (status, first) = get_notifications(
        &router,
        "/app/v3/api/notification/notifications?page=1&page_size=2",
    )
    .await;
    assert_eq!(StatusCode::OK, status);
    let cursor = first["data"]["pageInfo"]["nextCursor"].as_str().unwrap();

    let (status, payload) = get_notifications(
        &router,
        &format!("/app/v3/api/notification/notifications?page=2&page_size=2&cursor={cursor}"),
    )
    .await;

    assert_eq!(StatusCode::BAD_REQUEST, status);
    assert!(
        payload["detail"]
            .as_str()
            .unwrap()
            .contains("must not be combined"),
        "unexpected detail: {payload}"
    );
}

#[tokio::test]
async fn app_notification_route_rejects_nonpositive_and_out_of_bound_legacy_pages() {
    let store = five_item_store();
    let router =
        sdkwork_cloudrouter_router_service::api::app_notification_router_with_store(store);

    for uri in [
        "/app/v3/api/notification/notifications?page=0&page_size=2",
        "/app/v3/api/notification/notifications?page=-1&page_size=2",
        // Offset (6000 - 1) * 2 = 11998 exceeds MAX_LEGACY_PAGE_OFFSET.
        "/app/v3/api/notification/notifications?page=6000&page_size=2",
    ] {
        let (status, _) = get_notifications(&router, uri).await;
        assert_eq!(StatusCode::BAD_REQUEST, status, "uri {uri} must be refused");
    }
}

#[derive(Debug)]
struct TestAppNotificationStore {
    items: Vec<AppNotificationItem>,
    queries: Mutex<Vec<AppNotificationQuery>>,
    acknowledge_commands: Mutex<Vec<AcknowledgeAppNotificationCommand>>,
    popup_seen_commands: Mutex<Vec<MarkAppNotificationPopupSeenCommand>>,
}

impl TestAppNotificationStore {
    fn new(items: Vec<AppNotificationItem>) -> Self {
        Self {
            items,
            queries: Mutex::new(Vec::new()),
            acknowledge_commands: Mutex::new(Vec::new()),
            popup_seen_commands: Mutex::new(Vec::new()),
        }
    }
}

impl AppNotificationStore for TestAppNotificationStore {
    fn list_notifications<'a>(
        &'a self,
        query: AppNotificationQuery,
    ) -> AppNotificationFuture<'a, AppNotificationItems> {
        Box::pin(async move {
            let page_size = query.page_size;
            // Cursor semantics over the fixture order: `sort_id` carries the
            // next start index + 1 (wire decoding requires sort_id > 0).
            let start = query
                .cursor
                .as_ref()
                .map(|cursor| (cursor.sort_id - 1).max(0) as usize)
                .unwrap_or(0);
            self.queries.lock().unwrap().push(query);
            let start = start.min(self.items.len());
            let end = (start + usize::try_from(page_size).unwrap_or(0)).min(self.items.len());
            let has_more = end < self.items.len();
            let next_cursor = has_more.then(|| AppNotificationCursor {
                read_sort: 0,
                priority: 0,
                sort_time_micros: 1,
                sort_id: end as i64 + 1,
            });
            Ok(AppNotificationItems::new(
                self.items[start..end].to_vec(),
                next_cursor,
                has_more,
                page_size,
            ))
        })
    }

    fn mark_popup_seen<'a>(
        &'a self,
        command: MarkAppNotificationPopupSeenCommand,
    ) -> AppNotificationFuture<'a, ()> {
        Box::pin(async move {
            self.popup_seen_commands.lock().unwrap().push(command);
            Ok(())
        })
    }

    fn acknowledge<'a>(
        &'a self,
        command: AcknowledgeAppNotificationCommand,
    ) -> AppNotificationFuture<'a, ()> {
        Box::pin(async move {
            self.acknowledge_commands.lock().unwrap().push(command);
            Ok(())
        })
    }
}

async fn response_json(response: axum::response::Response) -> Value {
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    serde_json::from_slice(&bytes).unwrap()
}

#[allow(dead_code)]
fn assert_store_send_sync() {
    fn require_send_sync<T: Send + Sync>() {}
    require_send_sync::<TestAppNotificationStore>();
    let _ = DomainError::new("keeps DomainResult imported for trait signatures");
    let _: Option<DomainResult<()>> = None;
}
