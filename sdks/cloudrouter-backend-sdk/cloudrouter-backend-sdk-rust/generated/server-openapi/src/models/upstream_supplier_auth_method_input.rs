use serde::{Deserialize, Serialize};

/// Upstream supplier auth method input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierAuthMethodInput {
    /// Auth method code field on upstream supplier auth method input.
    #[serde(rename = "authMethodCode")]
    pub auth_method_code: String,

    /// Auth method name field on upstream supplier auth method input.
    #[serde(rename = "authMethodName")]
    pub auth_method_name: String,

    /// Auth type field on upstream supplier auth method input.
    #[serde(rename = "authType")]
    pub auth_type: String,

    /// Config schema field on upstream supplier auth method input.
    #[serde(rename = "configSchema")]
    pub config_schema: std::collections::HashMap<String, String>,

    /// Priority field on upstream supplier auth method input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Runtime auth config field on upstream supplier auth method input.
    #[serde(rename = "runtimeAuthConfig")]
    pub runtime_auth_config: serde_json::Value,

    /// Status field on upstream supplier auth method input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,
}
