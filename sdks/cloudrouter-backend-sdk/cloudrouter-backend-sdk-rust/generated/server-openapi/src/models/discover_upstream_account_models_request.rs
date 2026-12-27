use serde::{Deserialize, Serialize};

/// Discover upstream account models request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DiscoverUpstreamAccountModelsRequest {
    /// Account id field on discover upstream account models request.
    #[serde(rename = "accountId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_id: Option<String>,

    /// Api key field on discover upstream account models request.
    #[serde(rename = "apiKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub api_key: Option<String>,

    /// Auth method code field on discover upstream account models request.
    #[serde(rename = "authMethodCode")]
    pub auth_method_code: String,

    /// Base url field on discover upstream account models request.
    #[serde(rename = "baseUrl")]
    pub base_url: String,

    /// Supplier id field on discover upstream account models request.
    #[serde(rename = "supplierId")]
    pub supplier_id: String,

    /// Timeout ms field on discover upstream account models request.
    #[serde(rename = "timeoutMs")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timeout_ms: Option<i64>,
}
