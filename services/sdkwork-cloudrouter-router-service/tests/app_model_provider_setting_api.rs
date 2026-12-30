//! HTTP contract tests for the organization model-provider settings surface.

use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use sdkwork_cloudrouter_http::TrustedRequestSubject;
use sdkwork_cloudrouter_router_service::api::app_model_provider_setting_router_with_store;
use sdkwork_cloudrouter_router_service::domain::DomainError;
use sdkwork_cloudrouter_router_service::ports::{
    AppModelProviderGroupName, AppModelProviderSetting, AppModelProviderSettingFuture,
    AppModelProviderSettingStore, AppModelProviderSettingSubject, ModelProviderDownloadStrategy,
};
use tower::ServiceExt;

const ROUTE: &str = "/backend/v3/api/ai/model_provider_settings";

#[derive(Default)]
struct FakeStore {
    setting: Option<AppModelProviderSetting>,
    updates: Mutex<Vec<(ModelProviderDownloadStrategy, Option<Vec<AppModelProviderGroupName>>)>>,
}

impl AppModelProviderSettingStore for FakeStore {
    fn load_setting<'a>(
        &'a self,
        subject: AppModelProviderSettingSubject,
    ) -> AppModelProviderSettingFuture<'a, AppModelProviderSetting> {
        Box::pin(async move {
            if subject.organization_id != 42 {
                return Err(DomainError::new("wrong organization scope"));
            }
            Ok(self.setting.clone().unwrap_or(AppModelProviderSetting {
                download_strategy: ModelProviderDownloadStrategy::OrganizationPool,
                groups: Vec::new(),
            }))
        })
    }

    fn update_setting<'a>(
        &'a self,
        subject: AppModelProviderSettingSubject,
        strategy: ModelProviderDownloadStrategy,
        groups: Option<Vec<AppModelProviderGroupName>>,
    ) -> AppModelProviderSettingFuture<'a, AppModelProviderSetting> {
        Box::pin(async move {
            if subject.organization_id != 42 {
                return Err(DomainError::new("wrong organization scope"));
            }
            self.updates
                .lock()
                .expect("updates lock")
                .push((strategy, groups.clone()));
            Ok(AppModelProviderSetting {
                download_strategy: strategy,
                groups: groups.unwrap_or_default(),
            })
        })
    }
}

fn subject() -> TrustedRequestSubject {
    TrustedRequestSubject {
        tenant_id: 100_001,
        organization_id: 42,
        user_id: 7,
        operator_id: 7,
        operator_type: 1,
    }
}

fn request(method: &str, body: Option<&str>) -> Request<Body> {
    let mut builder = Request::builder()
        .method(method)
        .uri(ROUTE)
        .extension(subject());
    if body.is_some() {
        builder = builder.header("content-type", "application/json");
    }
    builder
        .body(body.map_or_else(Body::empty, |value| Body::from(value.to_owned())))
        .expect("request")
}

async fn json_body(response: axum::response::Response) -> serde_json::Value {
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body");
    serde_json::from_slice(&body).expect("json body")
}

#[tokio::test]
async fn returns_the_strategy_and_stored_group_names() {
    let store = Arc::new(FakeStore {
        setting: Some(AppModelProviderSetting {
            download_strategy: ModelProviderDownloadStrategy::PerUpstream,
            groups: vec![AppModelProviderGroupName {
                provider_key: "organization_pool".to_owned(),
                display_name: "Primary pool".to_owned(),
                display_name_i18n: BTreeMap::from([
                    ("en-US".to_owned(), "Primary pool".to_owned()),
                    ("zh-CN".to_owned(), "主模型池".to_owned()),
                ]),
            }],
        }),
        updates: Mutex::new(Vec::new()),
    });
    let response = app_model_provider_setting_router_with_store(store)
        .oneshot(request("GET", None))
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::OK);
    let payload = json_body(response).await;
    assert_eq!(payload["code"], 0);
    assert_eq!(payload["data"]["item"]["downloadStrategy"], "per_upstream");
    assert_eq!(
        payload["data"]["item"]["groups"][0]["providerKey"],
        "organization_pool"
    );
    assert_eq!(
        payload["data"]["item"]["groups"][0]["displayNameI18n"]["zh-CN"],
        "主模型池"
    );
}

#[tokio::test]
async fn normalizes_submitted_groups_and_omitted_groups_stays_none() {
    let store = Arc::new(FakeStore::default());
    let router = app_model_provider_setting_router_with_store(store.clone());
    let response = router
        .clone()
        .oneshot(request(
            "PUT",
            Some(
                r#"{"downloadStrategy":"per_upstream","groups":[{"providerKey":" OpenAI-Official ","displayName":"  My OpenAI  ","displayNameI18n":{"zh-CN":" 我的 OpenAI ","en-US":"My OpenAI"}}]}"#,
            ),
        ))
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::OK);
    let payload = json_body(response).await;
    assert_eq!(
        payload["data"]["item"]["groups"][0]["providerKey"],
        "openai-official"
    );
    assert_eq!(
        payload["data"]["item"]["groups"][0]["displayName"],
        "My OpenAI"
    );
    assert_eq!(
        payload["data"]["item"]["groups"][0]["displayNameI18n"]["zh-CN"],
        "我的 OpenAI"
    );

    let response = router
        .oneshot(request("PUT", Some(r#"{"downloadStrategy":"organization_pool"}"#)))
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::OK);
    let updates = store.updates.lock().expect("updates lock");
    assert_eq!(updates.len(), 2);
    assert_eq!(updates[0].0, ModelProviderDownloadStrategy::PerUpstream);
    assert!(updates[0].1.is_some());
    assert_eq!(updates[1].0, ModelProviderDownloadStrategy::OrganizationPool);
    assert!(updates[1].1.is_none());
}

#[tokio::test]
async fn rejects_invalid_strategy_groups_and_localized_names() {
    let store = Arc::new(FakeStore::default());
    for body in [
        r#"{"downloadStrategy":"unknown"}"#,
        r#"{"downloadStrategy":"per_upstream","groups":[{"providerKey":"Bad Key","displayName":"Name"}]}"#,
        r#"{"downloadStrategy":"per_upstream","groups":[{"providerKey":"openai","displayName":" "}]}"#,
        r#"{"downloadStrategy":"per_upstream","groups":[{"providerKey":"openai","displayName":"Name","displayNameI18n":[]}]}"#,
        r#"{"downloadStrategy":"per_upstream","groups":[{"providerKey":"openai","displayName":"Name","displayNameI18n":{"zh-CN":" "}}]}"#,
        r#"{"downloadStrategy":"per_upstream","groups":[{"providerKey":"openai","displayName":"One"},{"providerKey":"openai","displayName":"Two"}]}"#,
    ] {
        let response = app_model_provider_setting_router_with_store(store.clone())
            .oneshot(request("PUT", Some(body)))
            .await
            .expect("router answers");
        assert_eq!(response.status(), StatusCode::BAD_REQUEST, "body: {body}");
        let payload = json_body(response).await;
        assert_eq!(payload["code"], 40001);
    }
    assert!(store.updates.lock().expect("updates lock").is_empty());
}

#[tokio::test]
async fn rejects_a_tenant_login_with_organization_access_denied() {
    let store = Arc::new(FakeStore::default());
    let tenant_subject = TrustedRequestSubject {
        organization_id: 0,
        ..subject()
    };
    let request = Request::builder()
        .method("GET")
        .uri(ROUTE)
        .extension(tenant_subject)
        .body(Body::empty())
        .expect("request");
    let response = app_model_provider_setting_router_with_store(store)
        .oneshot(request)
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::FORBIDDEN);
    let payload = json_body(response).await;
    assert_eq!(payload["code"], 40304);
}
