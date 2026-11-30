use serde::{Deserialize, Serialize};

/// Upstream account verification schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountVerification {
    /// Account id field on upstream account verification.
    #[serde(rename = "accountId")]
    pub account_id: String,

    /// Credential id field on upstream account verification.
    #[serde(rename = "credentialId")]
    pub credential_id: String,

    /// Endpoint id field on upstream account verification.
    #[serde(rename = "endpointId")]
    pub endpoint_id: String,

    /// Id field on upstream account verification.
    pub id: String,

    /// Latency ms field on upstream account verification.
    #[serde(rename = "latencyMs")]
    pub latency_ms: String,

    /// Message field on upstream account verification.
    pub message: String,

    /// Status code field on upstream account verification.
    #[serde(rename = "statusCode")]
    pub status_code: i64,

    /// Success field on upstream account verification.
    pub success: bool,

    /// Supplier code field on upstream account verification.
    #[serde(rename = "supplierCode")]
    pub supplier_code: String,

    /// Verified at field on upstream account verification.
    #[serde(rename = "verifiedAt")]
    pub verified_at: String,
}
