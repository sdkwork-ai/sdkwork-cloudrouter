use serde::{Deserialize, Serialize};

/// Explain upstream account group route request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ExplainUpstreamAccountGroupRouteRequest {
    /// Api code field on explain upstream account group route request.
    #[serde(rename = "apiCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub api_code: Option<String>,

    /// Api key id field on explain upstream account group route request.
    #[serde(rename = "apiKeyId")]
    pub api_key_id: String,

    /// Billing meter field on explain upstream account group route request.
    #[serde(rename = "billingMeter")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_meter: Option<String>,

    /// Capability field on explain upstream account group route request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub capability: Option<String>,

    /// Catalog key field on explain upstream account group route request.
    #[serde(rename = "catalogKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub catalog_key: Option<String>,

    /// Model field on explain upstream account group route request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,

    /// Resource code field on explain upstream account group route request.
    #[serde(rename = "resourceCode")]
    pub resource_code: String,

    /// Route key field on explain upstream account group route request.
    #[serde(rename = "routeKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub route_key: Option<String>,
}
