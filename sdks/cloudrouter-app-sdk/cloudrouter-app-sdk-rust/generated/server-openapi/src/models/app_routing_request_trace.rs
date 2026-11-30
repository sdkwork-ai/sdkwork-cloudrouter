use serde::{Deserialize, Serialize};

/// App routing request trace schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingRequestTrace {
    /// Duration field on app routing request trace.
    pub duration: String,

    /// Ended at field on app routing request trace.
    #[serde(rename = "endedAt")]
    pub ended_at: String,

    /// Error message masked field on app routing request trace.
    #[serde(rename = "errorMessageMasked")]
    pub error_message_masked: String,

    /// Error type field on app routing request trace.
    #[serde(rename = "errorType")]
    pub error_type: String,

    /// Http method field on app routing request trace.
    #[serde(rename = "httpMethod")]
    pub http_method: String,

    /// Id field on app routing request trace.
    pub id: String,

    /// Model field on app routing request trace.
    pub model: String,

    /// Provider error code field on app routing request trace.
    #[serde(rename = "providerErrorCode")]
    pub provider_error_code: String,

    /// Request bytes field on app routing request trace.
    #[serde(rename = "requestBytes")]
    pub request_bytes: String,

    /// Request path field on app routing request trace.
    #[serde(rename = "requestPath")]
    pub request_path: String,

    /// Request payload hash field on app routing request trace.
    #[serde(rename = "requestPayloadHash")]
    pub request_payload_hash: String,

    /// Response bytes field on app routing request trace.
    #[serde(rename = "responseBytes")]
    pub response_bytes: String,

    /// Response payload hash field on app routing request trace.
    #[serde(rename = "responsePayloadHash")]
    pub response_payload_hash: String,

    /// Started at field on app routing request trace.
    #[serde(rename = "startedAt")]
    pub started_at: String,

    /// Status field on app routing request trace.
    pub status: String,

    /// Streaming field on app routing request trace.
    pub streaming: bool,

    /// Time field on app routing request trace.
    pub time: String,

    /// Tokens field on app routing request trace.
    pub tokens: String,

    /// Trace id field on app routing request trace.
    #[serde(rename = "traceId")]
    pub trace_id: String,

    /// Upstream account code field on app routing request trace.
    #[serde(rename = "upstreamAccountCode")]
    pub upstream_account_code: String,

    /// Upstream account group code field on app routing request trace.
    #[serde(rename = "upstreamAccountGroupCode")]
    pub upstream_account_group_code: String,

    /// Upstream account group id field on app routing request trace.
    #[serde(rename = "upstreamAccountGroupId")]
    pub upstream_account_group_id: String,

    /// Upstream account group name field on app routing request trace.
    #[serde(rename = "upstreamAccountGroupName")]
    pub upstream_account_group_name: String,

    /// Upstream account id field on app routing request trace.
    #[serde(rename = "upstreamAccountId")]
    pub upstream_account_id: String,

    /// Upstream account name field on app routing request trace.
    #[serde(rename = "upstreamAccountName")]
    pub upstream_account_name: String,
}
