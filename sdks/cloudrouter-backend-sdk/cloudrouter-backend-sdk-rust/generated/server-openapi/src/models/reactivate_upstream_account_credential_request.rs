use serde::{Deserialize, Serialize};

/// Reactivate upstream account credential request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ReactivateUpstreamAccountCredentialRequest {
    /// Credential name field on reactivate upstream account credential request.
    #[serde(rename = "credentialName")]
    pub credential_name: String,

    /// Priority field on reactivate upstream account credential request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,
}
