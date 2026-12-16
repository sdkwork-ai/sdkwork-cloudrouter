use serde::{Deserialize, Serialize};

/// App auth runtime settings response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppAuthRuntimeSettingsResponse {
    /// Account scope policy field on app auth runtime settings response.
    #[serde(rename = "accountScopePolicy")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_scope_policy: Option<serde_json::Value>,

    /// Invite code policy field on app auth runtime settings response.
    #[serde(rename = "inviteCodePolicy")]
    pub invite_code_policy: serde_json::Value,

    /// Left rail mode field on app auth runtime settings response.
    #[serde(rename = "leftRailMode")]
    pub left_rail_mode: String,

    /// Login methods field on app auth runtime settings response.
    #[serde(rename = "loginMethods")]
    pub login_methods: Vec<String>,

    /// Oauth login enabled field on app auth runtime settings response.
    #[serde(rename = "oauthLoginEnabled")]
    pub oauth_login_enabled: bool,

    /// Oauth providers field on app auth runtime settings response.
    #[serde(rename = "oauthProviders")]
    pub oauth_providers: Vec<String>,

    /// Oauth region field on app auth runtime settings response.
    #[serde(rename = "oauthRegion")]
    pub oauth_region: String,

    /// Qr login enabled field on app auth runtime settings response.
    #[serde(rename = "qrLoginEnabled")]
    pub qr_login_enabled: bool,

    /// Qr login type field on app auth runtime settings response.
    #[serde(rename = "qrLoginType")]
    pub qr_login_type: String,

    /// Recovery methods field on app auth runtime settings response.
    #[serde(rename = "recoveryMethods")]
    pub recovery_methods: Vec<String>,

    /// Register methods field on app auth runtime settings response.
    #[serde(rename = "registerMethods")]
    pub register_methods: Vec<String>,

    /// Verification policy field on app auth runtime settings response.
    #[serde(rename = "verificationPolicy")]
    pub verification_policy: serde_json::Value,
}
