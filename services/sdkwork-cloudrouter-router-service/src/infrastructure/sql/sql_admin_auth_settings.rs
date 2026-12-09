use serde::{Deserialize, Serialize};

use crate::domain::{DomainError, DomainResult};
use crate::ports::{
    auth_session_ttl_seconds, AdminAuthAccountScopePolicy, AdminAuthInviteCodePolicy,
    AdminAuthSettings, AdminAuthVerificationPolicy, AdminAuthWechatMiniProgram,
    AdminAuthWechatOfficialAccount, AdminAuthWechatSettings,
};

pub(crate) const AUTH_SETTINGS_SOURCE_TABLE: &str = "iam_auth_runtime_settings";
pub(crate) const AUTH_SETTINGS_AUDIT_TARGET_TYPE: i32 = 65;
pub(crate) const CONFIG_SCOPE_AUTH: i32 = 30;
pub(crate) const CONFIG_TYPE_AUTH_SETTINGS: i32 = AUTH_SETTINGS_AUDIT_TARGET_TYPE;

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
pub(crate) struct StoredAuthSettings {
    pub left_rail_mode: String,
    pub login_methods: Vec<String>,
    pub oauth_login_enabled: bool,
    pub oauth_providers: Vec<String>,
    pub oauth_region: String,
    pub qr_login_enabled: bool,
    pub qr_login_type: String,
    pub session_ttl_days: u32,
    pub recovery_methods: Vec<String>,
    pub register_methods: Vec<String>,
    pub verification_policy: StoredAuthVerificationPolicy,
    pub invite_code_policy: StoredAuthInviteCodePolicy,
    pub account_scope_policy: StoredAuthAccountScopePolicy,
    pub wechat: StoredAuthWechatSettings,
}

impl Default for StoredAuthSettings {
    fn default() -> Self {
        AdminAuthSettings::default().into()
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
pub(crate) struct StoredAuthInviteCodePolicy {
    pub register_required: bool,
    pub login_required: bool,
}

impl Default for StoredAuthInviteCodePolicy {
    fn default() -> Self {
        AdminAuthInviteCodePolicy::default().into()
    }
}

/// Persisted "personal / enterprise" channel switches.
///
/// Every field carries `#[serde(default)]` through the container attribute, so a
/// snapshot written before this policy existed resolves to
/// [`AdminAuthAccountScopePolicy::default`] instead of failing the whole read.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
pub(crate) struct StoredAuthAccountScopePolicy {
    pub personal_login_enabled: bool,
    pub enterprise_login_enabled: bool,
    pub personal_registration_enabled: bool,
    pub enterprise_registration_enabled: bool,
}

impl Default for StoredAuthAccountScopePolicy {
    fn default() -> Self {
        AdminAuthAccountScopePolicy::default().into()
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
pub(crate) struct StoredAuthVerificationPolicy {
    pub email_code_login_enabled: bool,
    pub email_registration_verification_required: bool,
    pub phone_code_login_enabled: bool,
    pub phone_registration_verification_required: bool,
}

impl Default for StoredAuthVerificationPolicy {
    fn default() -> Self {
        AdminAuthVerificationPolicy::default().into()
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
pub(crate) struct StoredAuthWechatSettings {
    pub web_login_origin: String,
    pub official_account: Option<StoredAuthWechatOfficialAccount>,
    pub mini_program: Option<StoredAuthWechatMiniProgram>,
}

impl Default for StoredAuthWechatSettings {
    fn default() -> Self {
        AdminAuthWechatSettings::default().into()
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
pub(crate) struct StoredAuthWechatOfficialAccount {
    pub account_id: String,
    pub display_name: String,
    pub app_id: String,
    pub original_id: String,
    pub scene: String,
}

impl Default for StoredAuthWechatOfficialAccount {
    fn default() -> Self {
        Self {
            account_id: String::new(),
            display_name: String::new(),
            app_id: String::new(),
            original_id: String::new(),
            scene: String::new(),
        }
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
pub(crate) struct StoredAuthWechatMiniProgram {
    pub account_id: String,
    pub display_name: String,
    pub app_id: String,
    pub path: String,
    pub env: String,
}

impl Default for StoredAuthWechatMiniProgram {
    fn default() -> Self {
        Self {
            account_id: String::new(),
            display_name: String::new(),
            app_id: String::new(),
            path: String::new(),
            env: "release".to_owned(),
        }
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct StoredAuthSettingsEnvelope {
    action: Option<String>,
    settings: StoredAuthSettings,
}

impl From<AdminAuthSettings> for StoredAuthSettings {
    fn from(value: AdminAuthSettings) -> Self {
        Self {
            left_rail_mode: value.left_rail_mode,
            login_methods: value.login_methods,
            oauth_login_enabled: value.oauth_login_enabled,
            oauth_providers: value.oauth_providers,
            oauth_region: value.oauth_region,
            qr_login_enabled: value.qr_login_enabled,
            qr_login_type: value.qr_login_type,
            session_ttl_days: value.session_ttl_days,
            recovery_methods: value.recovery_methods,
            register_methods: value.register_methods,
            verification_policy: value.verification_policy.into(),
            invite_code_policy: value.invite_code_policy.into(),
            account_scope_policy: value.account_scope_policy.into(),
            wechat: value.wechat.into(),
        }
    }
}

impl From<StoredAuthSettings> for AdminAuthSettings {
    fn from(value: StoredAuthSettings) -> Self {
        Self {
            left_rail_mode: value.left_rail_mode,
            login_methods: value.login_methods,
            oauth_login_enabled: value.oauth_login_enabled,
            oauth_providers: value.oauth_providers,
            oauth_region: value.oauth_region,
            qr_login_enabled: value.qr_login_enabled,
            qr_login_type: value.qr_login_type,
            session_ttl_days: value.session_ttl_days,
            recovery_methods: value.recovery_methods,
            register_methods: value.register_methods,
            verification_policy: value.verification_policy.into(),
            invite_code_policy: value.invite_code_policy.into(),
            account_scope_policy: value.account_scope_policy.into(),
            wechat: value.wechat.into(),
        }
    }
}

impl From<AdminAuthInviteCodePolicy> for StoredAuthInviteCodePolicy {
    fn from(value: AdminAuthInviteCodePolicy) -> Self {
        Self {
            register_required: value.register_required,
            login_required: value.login_required,
        }
    }
}

impl From<StoredAuthInviteCodePolicy> for AdminAuthInviteCodePolicy {
    fn from(value: StoredAuthInviteCodePolicy) -> Self {
        Self {
            register_required: value.register_required,
            login_required: value.login_required,
        }
    }
}

impl From<AdminAuthAccountScopePolicy> for StoredAuthAccountScopePolicy {
    fn from(value: AdminAuthAccountScopePolicy) -> Self {
        Self {
            personal_login_enabled: value.personal_login_enabled,
            enterprise_login_enabled: value.enterprise_login_enabled,
            personal_registration_enabled: value.personal_registration_enabled,
            enterprise_registration_enabled: value.enterprise_registration_enabled,
        }
    }
}

impl From<StoredAuthAccountScopePolicy> for AdminAuthAccountScopePolicy {
    fn from(value: StoredAuthAccountScopePolicy) -> Self {
        Self {
            personal_login_enabled: value.personal_login_enabled,
            enterprise_login_enabled: value.enterprise_login_enabled,
            personal_registration_enabled: value.personal_registration_enabled,
            enterprise_registration_enabled: value.enterprise_registration_enabled,
        }
    }
}

impl From<AdminAuthVerificationPolicy> for StoredAuthVerificationPolicy {
    fn from(value: AdminAuthVerificationPolicy) -> Self {
        Self {
            email_code_login_enabled: value.email_code_login_enabled,
            email_registration_verification_required: value
                .email_registration_verification_required,
            phone_code_login_enabled: value.phone_code_login_enabled,
            phone_registration_verification_required: value
                .phone_registration_verification_required,
        }
    }
}

impl From<StoredAuthVerificationPolicy> for AdminAuthVerificationPolicy {
    fn from(value: StoredAuthVerificationPolicy) -> Self {
        Self {
            email_code_login_enabled: value.email_code_login_enabled,
            email_registration_verification_required: value
                .email_registration_verification_required,
            phone_code_login_enabled: value.phone_code_login_enabled,
            phone_registration_verification_required: value
                .phone_registration_verification_required,
        }
    }
}

impl From<AdminAuthWechatSettings> for StoredAuthWechatSettings {
    fn from(value: AdminAuthWechatSettings) -> Self {
        Self {
            web_login_origin: value.web_login_origin,
            official_account: value.official_account.map(Into::into),
            mini_program: value.mini_program.map(Into::into),
        }
    }
}

impl From<StoredAuthWechatSettings> for AdminAuthWechatSettings {
    fn from(value: StoredAuthWechatSettings) -> Self {
        Self {
            web_login_origin: value.web_login_origin,
            official_account: value.official_account.map(Into::into),
            mini_program: value.mini_program.map(Into::into),
        }
    }
}

impl From<AdminAuthWechatOfficialAccount> for StoredAuthWechatOfficialAccount {
    fn from(value: AdminAuthWechatOfficialAccount) -> Self {
        Self {
            account_id: value.account_id,
            display_name: value.display_name,
            app_id: value.app_id,
            original_id: value.original_id,
            scene: value.scene,
        }
    }
}

impl From<StoredAuthWechatOfficialAccount> for AdminAuthWechatOfficialAccount {
    fn from(value: StoredAuthWechatOfficialAccount) -> Self {
        Self {
            account_id: value.account_id,
            display_name: value.display_name,
            app_id: value.app_id,
            original_id: value.original_id,
            scene: value.scene,
        }
    }
}

impl From<AdminAuthWechatMiniProgram> for StoredAuthWechatMiniProgram {
    fn from(value: AdminAuthWechatMiniProgram) -> Self {
        Self {
            account_id: value.account_id,
            display_name: value.display_name,
            app_id: value.app_id,
            path: value.path,
            env: value.env,
        }
    }
}

impl From<StoredAuthWechatMiniProgram> for AdminAuthWechatMiniProgram {
    fn from(value: StoredAuthWechatMiniProgram) -> Self {
        Self {
            account_id: value.account_id,
            display_name: value.display_name,
            app_id: value.app_id,
            path: value.path,
            env: value.env,
        }
    }
}

pub(crate) fn settings_payload(settings: &AdminAuthSettings) -> DomainResult<String> {
    serde_json::to_string(&StoredAuthSettings::from(settings.clone()))
        .map_err(|error| DomainError::new(error.to_string()))
}

pub(crate) fn settings_snapshot_payload(settings: &AdminAuthSettings) -> DomainResult<String> {
    serde_json::to_string(&StoredAuthSettingsEnvelope {
        action: Some("update_auth_settings".to_owned()),
        settings: StoredAuthSettings::from(settings.clone()),
    })
    .map_err(|error| DomainError::new(error.to_string()))
}

pub(crate) fn settings_from_payload(payload: &str) -> DomainResult<AdminAuthSettings> {
    if payload.trim().is_empty() {
        return Ok(AdminAuthSettings::default());
    }
    let value = serde_json::from_str::<serde_json::Value>(payload)
        .map_err(|error| DomainError::new(error.to_string()))?;
    let settings = value.get("settings").cloned().unwrap_or(value);
    serde_json::from_value::<StoredAuthSettings>(settings)
        .map(AdminAuthSettings::from)
        .map(AdminAuthSettings::normalized)
        .map_err(|error| DomainError::new(error.to_string()))
}

/// Reads the effective login-credential lifetime from a stored snapshot payload.
///
/// A legacy payload without `sessionTtlDays` (or with an out-of-range value)
/// resolves to the platform default through [`AdminAuthSettings::normalized`],
/// so existing installations keep their 30-day sessions.
pub(crate) fn session_ttl_seconds_from_payload(payload: &str) -> DomainResult<u64> {
    let settings = settings_from_payload(payload)?;
    Ok(auth_session_ttl_seconds(settings.session_ttl_days))
}

/// Reads the effective personal/enterprise channel policy from a snapshot.
///
/// A legacy payload written before the policy existed resolves to the platform
/// defaults through `serde(default)`, so a deployment that never opened the
/// settings page keeps both personal and enterprise login working exactly as
/// before.
pub(crate) fn account_scope_policy_from_payload(
    payload: &str,
) -> DomainResult<AdminAuthAccountScopePolicy> {
    let settings = settings_from_payload(payload)?;
    Ok(settings.account_scope_policy)
}

#[cfg(test)]
mod tests {
    use super::{session_ttl_seconds_from_payload, settings_from_payload};

    #[test]
    fn settings_from_payload_accepts_legacy_partial_snapshot() {
        let settings = settings_from_payload(
            r#"{"action":"update_auth_settings","settings":{"leftRailMode":"qr-only","qrLoginEnabled":false,"verificationPolicy":{"phoneCodeLoginEnabled":true}}}"#,
        )
        .unwrap();

        assert_eq!("highlights-only", settings.left_rail_mode);
        assert_eq!(
            vec!["password".to_owned(), "phoneCode".to_owned()],
            settings.login_methods
        );
        assert!(!settings.qr_login_enabled);
        assert!(!settings.verification_policy.email_code_login_enabled);
        assert!(settings.verification_policy.phone_code_login_enabled);
        assert_eq!(
            vec![
                "username".to_owned(),
                "email".to_owned(),
                "phone".to_owned()
            ],
            settings.register_methods
        );
        assert_eq!(
            vec!["email".to_owned(), "phone".to_owned()],
            settings.recovery_methods
        );
    }

    #[test]
    fn settings_from_payload_keeps_explicitly_disabled_flows() {
        let settings =
            settings_from_payload(r#"{"settings":{"registerMethods":[],"recoveryMethods":[]}}"#)
                .unwrap();

        assert!(settings.register_methods.is_empty());
        assert!(settings.recovery_methods.is_empty());
    }

    #[test]
    fn legacy_snapshot_defaults_login_ttl_to_thirty_days() {
        let seconds =
            session_ttl_seconds_from_payload(r#"{"settings":{"leftRailMode":"auto"}}"#).unwrap();

        assert_eq!(30 * 24 * 60 * 60, seconds);
    }

    #[test]
    fn snapshot_login_ttl_round_trips_configured_days() {
        let seconds =
            session_ttl_seconds_from_payload(r#"{"settings":{"sessionTtlDays":7}}"#).unwrap();

        assert_eq!(7 * 24 * 60 * 60, seconds);
    }

    #[test]
    fn out_of_range_snapshot_login_ttl_falls_back_to_default() {
        for payload in [
            r#"{"settings":{"sessionTtlDays":0}}"#,
            r#"{"settings":{"sessionTtlDays":31}}"#,
        ] {
            assert_eq!(
                30 * 24 * 60 * 60,
                session_ttl_seconds_from_payload(payload).unwrap()
            );
        }
    }

    #[test]
    fn settings_from_payload_round_trips_wechat_qr_associations() {
        let settings = settings_from_payload(
            r#"{
                "settings": {
                    "qrLoginEnabled": true,
                    "qrLoginType": "mini",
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
                            "env": "trial"
                        }
                    }
                }
            }"#,
        )
        .unwrap();

        assert!(settings.qr_login_enabled);
        assert_eq!("mini", settings.qr_login_type);
        assert_eq!(
            "https://cloudrouter.example.com",
            settings.wechat.web_login_origin
        );
        let official = settings.wechat.official_account.expect("official association");
        assert_eq!("1000000000000000001", official.account_id);
        assert_eq!("gh_123456", official.original_id);
        let mini = settings.wechat.mini_program.expect("mini association");
        assert_eq!("1000000000000000002", mini.account_id);
        assert_eq!("pages/auth/login", mini.path);
        assert_eq!("trial", mini.env);
    }

    #[test]
    fn legacy_standalone_wechat_entries_are_retired_without_a_channel() {
        // Pre-association snapshots carried standalone AppID/secret entries.
        // They are dropped, and the QR channel self-heals to `web` because the
        // retired entries never referenced an OAuth account.
        let settings = settings_from_payload(
            r#"{
                "settings": {
                    "qrLoginEnabled": true,
                    "qrLoginType": "official",
                    "wechat": {
                        "official": [
                            {
                                "key": "oa-main",
                                "name": "Main OA",
                                "appId": "wx1234567890abcdef",
                                "secretRef": "secret://wechat/oa-main/secret",
                                "tokenRef": "secret://wechat/oa-main/token",
                                "enabled": true,
                                "primary": true
                            }
                        ]
                    }
                }
            }"#,
        )
        .unwrap();

        assert_eq!("web", settings.qr_login_type);
        assert!(settings.wechat.official_account.is_none());
        assert!(settings.wechat.mini_program.is_none());
        assert!(settings.wechat.web_login_origin.is_empty());
    }

    #[test]
    fn unusable_url_channel_origin_falls_back_to_the_serving_site() {
        for payload in [
            r#"{"settings":{"wechat":{"webLoginOrigin":"ftp://example.com"}}}"#,
            r#"{"settings":{"wechat":{"webLoginOrigin":"https://example.com/auth/login"}}}"#,
            r#"{"settings":{"wechat":{"webLoginOrigin":"https://example.com?x=1"}}}"#,
            r#"{"settings":{"wechat":{"webLoginOrigin":"https://user@example.com"}}}"#,
        ] {
            let settings = settings_from_payload(payload).unwrap();
            assert!(
                settings.wechat.web_login_origin.is_empty(),
                "unexpected origin for {payload}"
            );
        }
    }

    #[test]
    fn snapshot_round_trip_serializes_only_account_associations() {
        let mut settings = crate::ports::AdminAuthSettings::default();
        settings.wechat.official_account = Some(crate::ports::AdminAuthWechatOfficialAccount {
            account_id: "1000000000000000001".to_owned(),
            display_name: "Main OA".to_owned(),
            app_id: "wx1234567890abcdef".to_owned(),
            original_id: "gh_123456".to_owned(),
            scene: String::new(),
        });

        let payload = super::settings_payload(&settings).unwrap();
        assert!(payload.contains("\"officialAccount\""));
        assert!(payload.contains("\"accountId\":\"1000000000000000001\""));
        assert!(!payload.contains("secretRef"));
        assert!(!payload.contains("\"official\":["));
    }
}
