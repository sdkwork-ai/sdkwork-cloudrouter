//! HTTP contract tests for the organization-scoped model-provider config read.

use std::collections::BTreeMap;
use std::sync::Arc;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use sdkwork_cloudrouter_http::TrustedRequestSubject;
use sdkwork_cloudrouter_router_service::api::app_model_provider_config_router_with_store;
use sdkwork_cloudrouter_router_service::domain::{DomainError, DomainResult};
use sdkwork_cloudrouter_router_service::ports::{
    AppModelProvider, AppModelProviderConfig, AppModelProviderConfigFuture,
    AppModelProviderConfigStore, AppModelProviderConfigSubject, AppModelProviderModel,
};
use tower::ServiceExt;

const ROUTE: &str = "/app/v3/api/ai/model_provider_config";

struct FakeStore {
    config: AppModelProviderConfig,
    fail: bool,
}

impl AppModelProviderConfigStore for FakeStore {
    fn load_model_provider_config<'a>(
        &'a self,
        subject: AppModelProviderConfigSubject,
    ) -> AppModelProviderConfigFuture<'a, AppModelProviderConfig> {
        Box::pin(async move {
            if subject.organization_id != 42 {
                return Err(DomainError::new("wrong organization scope"));
            }
            if self.fail {
                return Err(DomainError::new("store unavailable"));
            }
            Ok(self.config.clone())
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

fn config() -> AppModelProviderConfig {
    AppModelProviderConfig {
        schema_version: "1.0.0".to_owned(),
        version: "abc123".to_owned(),
        updated_at: "2026-12-28T00:00:00.000Z".to_owned(),
        providers: vec![AppModelProvider {
            provider: "sdkwork".to_owned(),
            provider_code: "sdkwork".to_owned(),
            display_name: "SDKWork".to_owned(),
            display_name_i18n: BTreeMap::from([("zh-CN".to_owned(), "SDKWork 中文".to_owned())]),
            supplier_type: "relay".to_owned(),
            protocol: "openai_chat_completions".to_owned(),
            api: "openai-completions".to_owned(),
            sort_order: 10,
            upstream_id: "42".to_owned(),
            api_key: "ok-42-0123456789abcdef".to_owned(),
            models: vec![AppModelProviderModel {
                id: "deepseek/deepseek-flash".to_owned(),
                name: "DeepSeek Flash".to_owned(),
                vendor_code: "deepseek".to_owned(),
                model_id: "deepseek-flash".to_owned(),
            }],
        }],
    }
}

fn get_request() -> Request<Body> {
    get_request_for(subject())
}

fn get_request_for(subject: TrustedRequestSubject) -> Request<Body> {
    Request::builder()
        .method("GET")
        .uri(ROUTE)
        .extension(subject)
        .body(Body::empty())
        .expect("request")
}

#[tokio::test]
async fn returns_the_scoped_provider_document_with_validator_headers() {
    let store = Arc::new(FakeStore {
        config: config(),
        fail: false,
    });
    let response = app_model_provider_config_router_with_store(store)
        .oneshot(get_request())
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(
        response
            .headers()
            .get("etag")
            .and_then(|value| value.to_str().ok()),
        Some("\"mpc-abc123-u7\"")
    );
    assert_eq!(
        response
            .headers()
            .get("cache-control")
            .and_then(|value| value.to_str().ok()),
        Some("no-cache")
    );
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body");
    let payload: serde_json::Value = serde_json::from_slice(&body).expect("json body");
    assert_eq!(payload["code"], 0);
    assert_eq!(payload["data"]["schemaVersion"], "1.0.0");
    assert_eq!(payload["data"]["version"], "abc123");
    assert_eq!(payload["data"]["providers"][0]["provider"], "sdkwork");
    assert_eq!(payload["data"]["providers"][0]["displayName"], "SDKWork");
    assert_eq!(
        payload["data"]["providers"][0]["displayNameI18n"]["zh-CN"],
        "SDKWork 中文"
    );
    assert_eq!(payload["data"]["providers"][0]["api"], "openai-completions");
    assert_eq!(payload["data"]["providers"][0]["upstreamId"], "42");
    assert_eq!(
        payload["data"]["providers"][0]["apiKey"],
        "ok-42-0123456789abcdef"
    );
    assert_eq!(
        payload["data"]["providers"][0]["models"][0]["id"],
        "deepseek/deepseek-flash"
    );
}

#[tokio::test]
async fn answers_not_modified_when_if_none_match_matches() {
    let store = Arc::new(FakeStore {
        config: config(),
        fail: false,
    });
    let request = Request::builder()
        .method("GET")
        .uri(ROUTE)
        .header("if-none-match", "\"mpc-abc123-u7\"")
        .extension(subject())
        .body(Body::empty())
        .expect("request");
    let response = app_model_provider_config_router_with_store(store)
        .oneshot(request)
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::NOT_MODIFIED);
}

#[tokio::test]
async fn validator_is_isolated_per_organization_member() {
    let store = Arc::new(FakeStore {
        config: config(),
        fail: false,
    });
    let other_member = TrustedRequestSubject {
        user_id: 8,
        operator_id: 8,
        ..subject()
    };
    let request = Request::builder()
        .method("GET")
        .uri(ROUTE)
        .header("if-none-match", "\"mpc-abc123-u7\"")
        .extension(other_member)
        .body(Body::empty())
        .expect("request");
    let response = app_model_provider_config_router_with_store(store)
        .oneshot(request)
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(
        response
            .headers()
            .get("etag")
            .and_then(|value| value.to_str().ok()),
        Some("\"mpc-abc123-u8\"")
    );
}

#[tokio::test]
async fn rejects_a_tenant_login_with_organization_access_denied() {
    let store = Arc::new(FakeStore {
        config: config(),
        fail: false,
    });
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
    let response = app_model_provider_config_router_with_store(store)
        .oneshot(request)
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::FORBIDDEN);
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body");
    let payload: serde_json::Value = serde_json::from_slice(&body).expect("json body");
    assert_eq!(payload["code"], 40304);
}

#[tokio::test]
async fn requires_an_authenticated_subject_and_maps_store_failures_to_problem_detail() {
    let store = Arc::new(FakeStore {
        config: config(),
        fail: true,
    });
    let response = app_model_provider_config_router_with_store(store.clone())
        .oneshot(get_request())
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);

    let request = Request::builder()
        .method("GET")
        .uri(ROUTE)
        .body(Body::empty())
        .expect("request");
    let response = app_model_provider_config_router_with_store(store)
        .oneshot(request)
        .await
        .expect("router answers");
    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}

#[allow(dead_code)]
fn _assert_domain_result_alias<T>(result: DomainResult<T>) -> DomainResult<T> {
    result
}
