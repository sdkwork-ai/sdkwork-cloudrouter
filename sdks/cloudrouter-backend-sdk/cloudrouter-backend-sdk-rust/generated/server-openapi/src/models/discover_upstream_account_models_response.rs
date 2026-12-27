use serde::{Deserialize, Serialize};

/// Discover upstream account models response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DiscoverUpstreamAccountModelsResponse {
    /// Account id field on discover upstream account models response.
    #[serde(rename = "accountId")]
    pub account_id: String,

    /// Auth method code field on discover upstream account models response.
    #[serde(rename = "authMethodCode")]
    pub auth_method_code: String,

    /// Base url field on discover upstream account models response.
    #[serde(rename = "baseUrl")]
    pub base_url: String,

    /// Discovered at field on discover upstream account models response.
    #[serde(rename = "discoveredAt")]
    pub discovered_at: String,

    /// Latency ms field on discover upstream account models response.
    #[serde(rename = "latencyMs")]
    pub latency_ms: String,

    /// Models field on discover upstream account models response.
    pub models: Vec<String>,

    /// Status code field on discover upstream account models response.
    #[serde(rename = "statusCode")]
    pub status_code: i64,

    /// Supplier code field on discover upstream account models response.
    #[serde(rename = "supplierCode")]
    pub supplier_code: String,

    /// Supplier id field on discover upstream account models response.
    #[serde(rename = "supplierId")]
    pub supplier_id: String,
}
