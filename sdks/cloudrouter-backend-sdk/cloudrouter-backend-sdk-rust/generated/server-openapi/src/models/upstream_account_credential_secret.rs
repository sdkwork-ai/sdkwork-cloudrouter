use serde::{Deserialize, Serialize};

/// Upstream account credential secret schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountCredentialSecret {
    /// Account id field on upstream account credential secret.
    #[serde(rename = "accountId")]
    pub account_id: String,

    /// Auth method code field on upstream account credential secret.
    #[serde(rename = "authMethodCode")]
    pub auth_method_code: String,

    /// Credential name field on upstream account credential secret.
    #[serde(rename = "credentialName")]
    pub credential_name: String,

    /// Credential version field on upstream account credential secret.
    #[serde(rename = "credentialVersion")]
    pub credential_version: String,

    /// Id field on upstream account credential secret.
    pub id: String,

    /// Is active field on upstream account credential secret.
    #[serde(rename = "isActive")]
    pub is_active: bool,

    /// Masked label field on upstream account credential secret.
    #[serde(rename = "maskedLabel")]
    pub masked_label: String,

    /// Secret field on upstream account credential secret.
    pub secret: String,

    /// Status field on upstream account credential secret.
    pub status: i64,
}
