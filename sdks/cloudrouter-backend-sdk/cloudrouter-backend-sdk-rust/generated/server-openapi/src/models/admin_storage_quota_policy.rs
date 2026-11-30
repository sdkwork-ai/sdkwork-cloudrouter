use serde::{Deserialize, Serialize};

/// Admin storage quota policy schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageQuotaPolicy {
    /// Created at field on admin storage quota policy.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Enforcement field on admin storage quota policy.
    pub enforcement: String,

    /// Id field on admin storage quota policy.
    pub id: String,

    /// Quota limit bytes field on admin storage quota policy.
    #[serde(rename = "quotaLimitBytes")]
    pub quota_limit_bytes: String,

    /// Scope id field on admin storage quota policy.
    #[serde(rename = "scopeId")]
    pub scope_id: String,

    /// Scope type field on admin storage quota policy.
    #[serde(rename = "scopeType")]
    pub scope_type: String,

    /// Single file limit bytes field on admin storage quota policy.
    #[serde(rename = "singleFileLimitBytes")]
    pub single_file_limit_bytes: String,

    /// Status field on admin storage quota policy.
    pub status: String,

    /// Updated at field on admin storage quota policy.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,

    /// Used bytes field on admin storage quota policy.
    #[serde(rename = "usedBytes")]
    pub used_bytes: String,
}
