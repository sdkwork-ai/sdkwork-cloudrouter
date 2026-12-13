use serde_json::json;

use super::merge::merge_update_request;
use super::request::AdminAuthSettingsUpdateRequest;
use crate::ports::{
    AdminAuthSettings, AdminAuthWechatMiniProgram, AdminAuthWechatOfficialAccount,
    MAX_AUTH_SESSION_TTL_DAYS,
};

#[test]
fn merge_update_request_accepts_username_registration_and_disabled_flows() {
    let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
        "registerMethods": ["username"],
        "recoveryMethods": []
    }))
    .unwrap();

    let settings = merge_update_request(
        MAX_AUTH_SESSION_TTL_DAYS,
        AdminAuthSettings::default(),
        request,
    )
    .unwrap();

    assert_eq!(vec!["username".to_owned()], settings.register_methods);
    assert!(settings.recovery_methods.is_empty());
}

#[test]
fn merge_update_request_merges_invite_code_policy_partial() {
    let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
        "inviteCodePolicy": {
            "registerRequired": true
        }
    }))
    .unwrap();

    let settings = merge_update_request(
        MAX_AUTH_SESSION_TTL_DAYS,
        AdminAuthSettings::default(),
        request,
    )
    .unwrap();

    assert!(settings.invite_code_policy.register_required);
    assert!(!settings.invite_code_policy.login_required);
}

#[test]
fn merge_update_request_defaults_login_ttl_to_thirty_days() {
    let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({})).unwrap();

    let settings = merge_update_request(
        MAX_AUTH_SESSION_TTL_DAYS,
        AdminAuthSettings::default(),
        request,
    )
    .unwrap();

    assert_eq!(30, settings.session_ttl_days);
}

#[test]
fn merge_update_request_accepts_valid_login_ttl() {
    for days in [1, 7, 30] {
        let request: AdminAuthSettingsUpdateRequest =
            serde_json::from_value(json!({ "sessionTtlDays": days })).unwrap();

        let settings = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap();

        assert_eq!(days, settings.session_ttl_days);
    }
}

#[test]
fn merge_update_request_rejects_login_ttl_outside_supported_window() {
    for days in [0, 31, 3_650] {
        let request: AdminAuthSettingsUpdateRequest =
            serde_json::from_value(json!({ "sessionTtlDays": days })).unwrap();

        let error = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap_err();

        assert!(
            error.contains("sessionTtlDays must be between 1 and 30"),
            "unexpected error for {days}: {error}"
        );
    }
}

#[test]
fn configured_verifier_max_bounds_the_accepted_login_ttl() {
    let request: AdminAuthSettingsUpdateRequest =
        serde_json::from_value(json!({ "sessionTtlDays": 8 })).unwrap();

    let error = merge_update_request(7, AdminAuthSettings::default(), request).unwrap_err();

    assert!(error.contains("sessionTtlDays must be between 1 and 7"));
}

#[test]
fn merge_update_request_accepts_wechat_account_associations() {
    let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
        "qrLoginEnabled": true,
        "qrLoginType": "official",
        "wechat": {
            "webLoginOrigin": "https://cloudrouter.example.com/",
            "officialAccount": {
                "accountId": "1000000000000000001",
                "displayName": "Main OA",
                "appId": "wx1234567890abcdef",
                "originalId": "gh_123456",
                "scene": "login"
            },
            "miniProgram": {
                "accountId": "1000000000000000002",
                "displayName": "Main Mini",
                "appId": "wxabcdef1234567890",
                "path": "pages/auth/login",
                "env": "release"
            }
        }
    }))
    .unwrap();

    let settings = merge_update_request(
        MAX_AUTH_SESSION_TTL_DAYS,
        AdminAuthSettings::default(),
        request,
    )
    .unwrap();

    assert_eq!("official", settings.qr_login_type);
    assert!(settings.qr_login_enabled);
    assert_eq!(
        "https://cloudrouter.example.com",
        settings.wechat.web_login_origin
    );
    let official = settings.wechat.official_account.expect("official association");
    assert_eq!("1000000000000000001", official.account_id);
    assert_eq!("Main OA", official.display_name);
    assert_eq!("gh_123456", official.original_id);
    let mini = settings.wechat.mini_program.expect("mini association");
    assert_eq!("1000000000000000002", mini.account_id);
    assert_eq!("pages/auth/login", mini.path);
    assert_eq!("release", mini.env);
}

#[test]
fn merge_update_request_rejects_wechat_channel_without_association() {
    for (qr_login_type, expected) in [
        ("official", "wechat.officialAccount"),
        ("mini", "wechat.miniProgram"),
    ] {
        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
            "qrLoginEnabled": true,
            "qrLoginType": qr_login_type,
        }))
        .unwrap();

        let error = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap_err();

        assert!(
            error.contains(expected),
            "unexpected error for {qr_login_type}: {error}"
        );
    }
}

#[test]
fn merge_update_request_rejects_mini_path_with_leading_slash_or_query() {
    for path in ["/pages/auth/login", "pages/auth/login?qrKey=bad"] {
        let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
            "wechat": {
                "miniProgram": {
                    "accountId": "1000000000000000002",
                    "displayName": "Main Mini",
                    "appId": "wxabcdef1234567890",
                    "path": path,
                    "env": "release"
                }
            }
        }))
        .unwrap();

        let error = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap_err();
        assert!(error.contains("wechat.miniProgram.path"));
    }
}

#[test]
fn merge_update_request_clears_association_with_explicit_null() {
    let mut current = AdminAuthSettings::default();
    current.wechat.official_account = Some(AdminAuthWechatOfficialAccount {
        account_id: "1000000000000000001".to_owned(),
        display_name: "Main OA".to_owned(),
        app_id: "wx1234567890abcdef".to_owned(),
        original_id: String::new(),
        scene: String::new(),
    });

    let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
        "wechat": { "officialAccount": null }
    }))
    .unwrap();

    let settings = merge_update_request(MAX_AUTH_SESSION_TTL_DAYS, current, request).unwrap();

    assert!(settings.wechat.official_account.is_none());
}

#[test]
fn merge_update_request_keeps_association_when_wechat_field_is_omitted() {
    let mut current = AdminAuthSettings::default();
    current.wechat.mini_program = Some(AdminAuthWechatMiniProgram {
        account_id: "1000000000000000002".to_owned(),
        display_name: "Main Mini".to_owned(),
        app_id: "wxabcdef1234567890".to_owned(),
        path: "pages/auth/login".to_owned(),
        env: "release".to_owned(),
    });

    let request: AdminAuthSettingsUpdateRequest =
        serde_json::from_value(json!({ "sessionTtlDays": 7 })).unwrap();

    let settings = merge_update_request(MAX_AUTH_SESSION_TTL_DAYS, current, request).unwrap();

    assert!(settings.wechat.mini_program.is_some());
}

#[test]
fn merge_update_request_rejects_non_decimal_account_id() {
    let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
        "wechat": {
            "officialAccount": {
                "accountId": "oa-main",
                "displayName": "Main OA",
                "appId": "wx1234567890abcdef"
            }
        }
    }))
    .unwrap();

    let error = merge_update_request(
        MAX_AUTH_SESSION_TTL_DAYS,
        AdminAuthSettings::default(),
        request,
    )
    .unwrap_err();

    assert!(error.contains("wechat.officialAccount.accountId"));
}

#[test]
fn merge_update_request_rejects_a_path_or_non_http_url_channel_origin() {
    for origin in [
        "https://cloudrouter.example.com/auth/login",
        "ftp://cloudrouter.example.com",
        "https://user@cloudrouter.example.com",
        "https://cloudrouter.example.com?x=1",
    ] {
        let request: AdminAuthSettingsUpdateRequest =
            serde_json::from_value(json!({ "wechat": { "webLoginOrigin": origin } }))
                .unwrap();

        let error = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap_err();

        assert!(
            error.contains("wechat.webLoginOrigin"),
            "unexpected error for {origin}: {error}"
        );
    }
}

#[test]
fn url_channel_origin_may_be_empty_or_an_http_origin() {
    for (origin, expected) in [
        ("", ""),
        ("http://127.0.0.1:4734/", "http://127.0.0.1:4734"),
        ("https://router.sdkwork.com", "https://router.sdkwork.com"),
    ] {
        let request: AdminAuthSettingsUpdateRequest =
            serde_json::from_value(json!({ "wechat": { "webLoginOrigin": origin } }))
                .unwrap();

        let settings = merge_update_request(
            MAX_AUTH_SESSION_TTL_DAYS,
            AdminAuthSettings::default(),
            request,
        )
        .unwrap();

        assert_eq!(expected, settings.wechat.web_login_origin);
    }
}

#[test]
fn disabling_qr_login_allows_an_unassociated_wechat_channel() {
    let request: AdminAuthSettingsUpdateRequest = serde_json::from_value(json!({
        "qrLoginEnabled": false,
        "qrLoginType": "official"
    }))
    .unwrap();

    let settings = merge_update_request(
        MAX_AUTH_SESSION_TTL_DAYS,
        AdminAuthSettings::default(),
        request,
    )
    .unwrap();

    assert!(!settings.qr_login_enabled);
    // The snapshot self-heals to a channel the deployment can serve.
    assert_eq!("web", settings.qr_login_type);
}
