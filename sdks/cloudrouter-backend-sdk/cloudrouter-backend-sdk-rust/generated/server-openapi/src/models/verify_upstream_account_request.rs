use serde::{Deserialize, Serialize};

/// Verify upstream account request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct VerifyUpstreamAccountRequest {
    /// Credential id field on verify upstream account request.
    #[serde(rename = "credentialId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub credential_id: Option<String>,

    /// Endpoint id field on verify upstream account request.
    #[serde(rename = "endpointId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub endpoint_id: Option<String>,

    /// Timeout ms field on verify upstream account request.
    #[serde(rename = "timeoutMs")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timeout_ms: Option<i64>,
}
