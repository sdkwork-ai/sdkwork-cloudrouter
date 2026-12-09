//! API regression tests for the admin auth-settings surface.
//!
//! The login-credential lifetime is a security policy: the read model must
//! expose the configured value and the deployment's verifier cap, the update
//! path must reject values outside that range, and an unrelated update must
//! never reset the lifetime.

pub mod common;

use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::StatusCode;
use sdkwork_cloudrouter_router_service::application::EntityUuidGenerator;
use sdkwork_cloudrouter_router_service::domain::DomainResult;
use sdkwork_cloudrouter_router_service::ports::{
    AdminAuthSettings, AdminAuthSettingsFuture, AdminAuthSettingsStore, GetAdminAuthSettingsQuery,
    GetAdminAuthSettingsScopeQuery, UpdateAdminAuthSettingsCommand,
};
use serde_json::Value;
use tower::ServiceExt;

#[derive(Default)]
struct TestAuthSettingsStore {
    settings: Mutex<Option<AdminAuthSettings>>,
}

impl AdminAuthSettingsStore for TestAuthSettingsStore {
    fn get_auth_settings<'a>(
        &'a self,
        _query: GetAdminAuthSettingsQuery,
    ) -> AdminAuthSettingsFuture<'a, AdminAuthSettings> {
        Box::pin(async move {
            Ok(self
                .settings
                .lock()
                .expect("auth settings store lock")
                .clone()
                .unwrap_or_default())
        })
    }

    fn get_auth_settings_for_scope<'a>(
        &'a self,
        _query: GetAdminAuthSettingsScopeQuery,
    ) -> AdminAuthSettingsFuture<'a, AdminAuthSettings> {
        Box::pin(async move { Ok(AdminAuthSettings::default()) })
    }

    fn update_auth_settings<'a>(
        &'a self,
        command: UpdateAdminAuthSettingsCommand,
    ) -> AdminAuthSettingsFuture<'a, AdminAuthSettings> {
        Box::pin(async move {
            let settings = command.settings;
            *self.settings.lock().expect("auth settings store lock") = Some(settings.clone());
            Ok(settings)
        })
    }
}

struct TestUuidGenerator;

impl EntityUuidGenerator for TestUuidGenerator {
    fn generate_entity_uuid(&self) -> DomainResult<String> {
        Ok("test-uuid".to_owned())
    }
}

fn router_with_max(max_session_ttl_days: u32) -> axum::Router {
    sdkwork_cloudrouter_router_service::api::admin_auth_settings_router_with_store(
        Arc::new(TestAuthSettingsStore::default()),
        Arc::new(TestUuidGenerator),
        max_session_ttl_days,
    )
}

async fn settings_request(
    router: axum::Router,
    method: &str,
    body: Body,
) -> (StatusCode, Value) {
    let response = router
        .oneshot(common::web_framework_backend_request(
            method,
            "/backend/v3/api/system/auth/settings",
            body,
            "100001",
            Some("0"),
            "30",
        ))
        .await
        .unwrap();
    let status = response.status();
    let payload = json_payload(response).await;
    (status, payload)
}

#[tokio::test]
async fn auth_settings_default_to_thirty_days_and_report_the_verifier_cap() {
    let (status, payload) = settings_request(router_with_max(30), "GET", Body::empty()).await;

    assert_eq!(StatusCode::OK, status);
    assert_eq!(0, payload["code"].as_i64().unwrap());
    assert_eq!(30, payload["data"]["sessionTtlDays"]);
    assert_eq!(30, payload["data"]["sessionTtlDaysMax"]);
}

#[tokio::test]
async fn auth_settings_update_persists_the_login_lifetime() {
    let router = router_with_max(30);
    let (status, payload) = settings_request(
        router.clone(),
        "PATCH",
        Body::from(r#"{"sessionTtlDays":7}"#),
    )
    .await;

    assert_eq!(StatusCode::OK, status);
    assert_eq!(7, payload["data"]["sessionTtlDays"]);

    let (status, payload) = settings_request(router, "GET", Body::empty()).await;
    assert_eq!(StatusCode::OK, status);
    assert_eq!(7, payload["data"]["sessionTtlDays"]);
    assert_eq!(30, payload["data"]["sessionTtlDaysMax"]);
}

#[tokio::test]
async fn auth_settings_update_rejects_a_lifetime_above_the_verifier_cap() {
    let (status, payload) = settings_request(
        router_with_max(7),
        "PATCH",
        Body::from(r#"{"sessionTtlDays":8}"#),
    )
    .await;

    assert_eq!(StatusCode::BAD_REQUEST, status);
    assert_ne!(0, payload["code"].as_i64().unwrap());
}

#[tokio::test]
async fn unrelated_auth_settings_update_keeps_the_login_lifetime() {
    let router = router_with_max(30);
    let (status, _) = settings_request(
        router.clone(),
        "PATCH",
        Body::from(r#"{"sessionTtlDays":7}"#),
    )
    .await;
    assert_eq!(StatusCode::OK, status);

    let (status, payload) = settings_request(
        router,
        "PATCH",
        Body::from(r#"{"leftRailMode":"auto"}"#),
    )
    .await;

    assert_eq!(StatusCode::OK, status);
    assert_eq!(7, payload["data"]["sessionTtlDays"]);
}

/// A deployment that never saved a policy offers both login channels and keeps
/// enterprise self-service registration opt-in.
#[tokio::test]
async fn auth_settings_default_account_scope_policy_offers_both_login_channels() {
    let (status, payload) = settings_request(router_with_max(30), "GET", Body::empty()).await;

    assert_eq!(StatusCode::OK, status);
    let policy = &payload["data"]["accountScopePolicy"];
    assert_eq!(true, policy["personalLoginEnabled"]);
    assert_eq!(true, policy["enterpriseLoginEnabled"]);
    assert_eq!(true, policy["personalRegistrationEnabled"]);
    assert_eq!(false, policy["enterpriseRegistrationEnabled"]);
}

#[tokio::test]
async fn auth_settings_update_persists_account_scope_switches() {
    let router = router_with_max(30);
    let (status, payload) = settings_request(
        router.clone(),
        "PATCH",
        Body::from(
            r#"{"accountScopePolicy":{"personalLoginEnabled":false,"enterpriseLoginEnabled":true,"personalRegistrationEnabled":false,"enterpriseRegistrationEnabled":true}}"#,
        ),
    )
    .await;

    assert_eq!(StatusCode::OK, status);
    assert_eq!(false, payload["data"]["accountScopePolicy"]["personalLoginEnabled"]);
    assert_eq!(true, payload["data"]["accountScopePolicy"]["enterpriseRegistrationEnabled"]);
    // An unrelated field in the same snapshot must not be reset by the new one.
    assert_eq!(30, payload["data"]["sessionTtlDays"]);

    let (status, payload) = settings_request(router, "GET", Body::empty()).await;
    assert_eq!(StatusCode::OK, status);
    assert_eq!(false, payload["data"]["accountScopePolicy"]["personalLoginEnabled"]);
    assert_eq!(true, payload["data"]["accountScopePolicy"]["enterpriseRegistrationEnabled"]);
}

/// Disabling both login channels would make the login page unreachable, so the
/// update must fail instead of silently re-enabling one.
#[tokio::test]
async fn auth_settings_update_rejects_disabling_every_login_channel() {
    let (status, payload) = settings_request(
        router_with_max(30),
        "PATCH",
        Body::from(
            r#"{"accountScopePolicy":{"personalLoginEnabled":false,"enterpriseLoginEnabled":false}}"#,
        ),
    )
    .await;

    assert_eq!(StatusCode::BAD_REQUEST, status);
    assert_ne!(0, payload["code"].as_i64().unwrap());
}

async fn json_payload(response: axum::response::Response) -> Value {
    use axum::body::to_bytes;

    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    if bytes.is_empty() {
        return Value::Null;
    }
    serde_json::from_slice(&bytes).unwrap_or(Value::Null)
}
