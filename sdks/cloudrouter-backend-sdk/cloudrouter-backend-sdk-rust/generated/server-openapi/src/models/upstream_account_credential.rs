use serde::{Deserialize, Serialize};

/// Upstream account credential schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountCredential {
    /// Auth method code field on upstream account credential.
    #[serde(rename = "authMethodCode")]
    pub auth_method_code: String,

    /// Credential name field on upstream account credential.
    #[serde(rename = "credentialName")]
    pub credential_name: String,

    /// Credential version field on upstream account credential.
    #[serde(rename = "credentialVersion")]
    pub credential_version: String,

    /// Expires at field on upstream account credential.
    #[serde(rename = "expiresAt")]
    pub expires_at: String,

    /// Id field on upstream account credential.
    pub id: String,

    /// Is active field on upstream account credential.
    #[serde(rename = "isActive")]
    pub is_active: bool,

    /// Last rotated at field on upstream account credential.
    #[serde(rename = "lastRotatedAt")]
    pub last_rotated_at: String,

    /// Last used at field on upstream account credential.
    #[serde(rename = "lastUsedAt")]
    pub last_used_at: String,

    /// Last verified at field on upstream account credential.
    #[serde(rename = "lastVerifiedAt")]
    pub last_verified_at: String,

    /// Masked label field on upstream account credential.
    #[serde(rename = "maskedLabel")]
    pub masked_label: String,

    /// Priority field on upstream account credential.
    pub priority: i64,

    /// Status field on upstream account credential.
    pub status: i64,
}
