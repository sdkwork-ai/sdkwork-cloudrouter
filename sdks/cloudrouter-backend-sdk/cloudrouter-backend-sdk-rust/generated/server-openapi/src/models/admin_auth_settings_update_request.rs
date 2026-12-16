use serde::{Deserialize, Serialize};

use crate::models::{AdminAuthInviteCodePolicyUpdateRequest};

/// AdminAuthSettingsUpdateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAuthSettingsUpdateRequest {
    /// accountScopePolicy field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "accountScopePolicy")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_scope_policy: Option<serde_json::Value>,

    /// inviteCodePolicy field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "inviteCodePolicy")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub invite_code_policy: Option<AdminAuthInviteCodePolicyUpdateRequest>,

    /// leftRailMode field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "leftRailMode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub left_rail_mode: Option<String>,

    /// loginMethods field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "loginMethods")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub login_methods: Option<Vec<String>>,

    /// oauthLoginEnabled field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "oauthLoginEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub oauth_login_enabled: Option<bool>,

    /// oauthProviders field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "oauthProviders")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub oauth_providers: Option<Vec<String>>,

    /// oauthRegion field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "oauthRegion")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub oauth_region: Option<String>,

    /// qrLoginEnabled field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "qrLoginEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub qr_login_enabled: Option<bool>,

    /// qrLoginType field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "qrLoginType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub qr_login_type: Option<String>,

    /// recoveryMethods field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "recoveryMethods")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_methods: Option<Vec<String>>,

    /// registerMethods field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "registerMethods")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub register_methods: Option<Vec<String>>,

    /// sessionTtlDays field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "sessionTtlDays")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub session_ttl_days: Option<i64>,

    /// verificationPolicy field on AdminAuthSettingsUpdateRequest.
    #[serde(rename = "verificationPolicy")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub verification_policy: Option<std::collections::HashMap<String, String>>,

    /// wechat field on AdminAuthSettingsUpdateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub wechat: Option<std::collections::HashMap<String, String>>,
}
