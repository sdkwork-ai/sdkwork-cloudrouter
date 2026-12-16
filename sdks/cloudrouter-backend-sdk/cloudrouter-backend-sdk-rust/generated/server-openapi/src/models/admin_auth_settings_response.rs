use serde::{Deserialize, Serialize};

use crate::models::{AdminAuthInviteCodePolicy};

/// AdminAuthSettingsResponse contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAuthSettingsResponse {
    /// accountScopePolicy field on AdminAuthSettingsResponse.
    #[serde(rename = "accountScopePolicy")]
    pub account_scope_policy: serde_json::Value,

    /// inviteCodePolicy field on AdminAuthSettingsResponse.
    #[serde(rename = "inviteCodePolicy")]
    pub invite_code_policy: AdminAuthInviteCodePolicy,

    /// leftRailMode field on AdminAuthSettingsResponse.
    #[serde(rename = "leftRailMode")]
    pub left_rail_mode: String,

    /// loginMethods field on AdminAuthSettingsResponse.
    #[serde(rename = "loginMethods")]
    pub login_methods: Vec<String>,

    /// oauthLoginEnabled field on AdminAuthSettingsResponse.
    #[serde(rename = "oauthLoginEnabled")]
    pub oauth_login_enabled: bool,

    /// oauthProviders field on AdminAuthSettingsResponse.
    #[serde(rename = "oauthProviders")]
    pub oauth_providers: Vec<String>,

    /// oauthRegion field on AdminAuthSettingsResponse.
    #[serde(rename = "oauthRegion")]
    pub oauth_region: String,

    /// qrLoginEnabled field on AdminAuthSettingsResponse.
    #[serde(rename = "qrLoginEnabled")]
    pub qr_login_enabled: bool,

    /// qrLoginType field on AdminAuthSettingsResponse.
    #[serde(rename = "qrLoginType")]
    pub qr_login_type: String,

    /// recoveryMethods field on AdminAuthSettingsResponse.
    #[serde(rename = "recoveryMethods")]
    pub recovery_methods: Vec<String>,

    /// registerMethods field on AdminAuthSettingsResponse.
    #[serde(rename = "registerMethods")]
    pub register_methods: Vec<String>,

    /// sessionTtlDays field on AdminAuthSettingsResponse.
    #[serde(rename = "sessionTtlDays")]
    pub session_ttl_days: i64,

    /// sessionTtlDaysMax field on AdminAuthSettingsResponse.
    #[serde(rename = "sessionTtlDaysMax")]
    pub session_ttl_days_max: i64,

    /// verificationPolicy field on AdminAuthSettingsResponse.
    #[serde(rename = "verificationPolicy")]
    pub verification_policy: std::collections::HashMap<String, String>,

    /// wechat field on AdminAuthSettingsResponse.
    pub wechat: std::collections::HashMap<String, String>,
}
