use serde::{Deserialize, Serialize};

/// Upstream supplier auth method schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierAuthMethod {
    /// Auth method code field on upstream supplier auth method.
    #[serde(rename = "authMethodCode")]
    pub auth_method_code: String,

    /// Auth method name field on upstream supplier auth method.
    #[serde(rename = "authMethodName")]
    pub auth_method_name: String,

    /// Auth type field on upstream supplier auth method.
    #[serde(rename = "authType")]
    pub auth_type: String,

    /// Config schema field on upstream supplier auth method.
    #[serde(rename = "configSchema")]
    pub config_schema: std::collections::HashMap<String, String>,

    /// Id field on upstream supplier auth method.
    pub id: String,

    /// Priority field on upstream supplier auth method.
    pub priority: i64,

    /// Runtime auth config field on upstream supplier auth method.
    #[serde(rename = "runtimeAuthConfig")]
    pub runtime_auth_config: serde_json::Value,

    /// Status field on upstream supplier auth method.
    pub status: i64,
}
