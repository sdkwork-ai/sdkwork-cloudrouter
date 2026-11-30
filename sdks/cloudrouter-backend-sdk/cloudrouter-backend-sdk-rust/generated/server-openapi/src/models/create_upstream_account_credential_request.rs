use serde::{Deserialize, Serialize};

/// Create upstream account credential request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateUpstreamAccountCredentialRequest {
    /// Credential name field on create upstream account credential request.
    #[serde(rename = "credentialName")]
    pub credential_name: String,

    /// Expires at field on create upstream account credential request.
    #[serde(rename = "expiresAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub expires_at: Option<String>,

    /// Priority field on create upstream account credential request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Secret field on create upstream account credential request.
    pub secret: String,
}
