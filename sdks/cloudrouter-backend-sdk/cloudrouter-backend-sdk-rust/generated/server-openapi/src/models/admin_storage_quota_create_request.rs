use serde::{Deserialize, Serialize};

/// Admin storage quota create request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageQuotaCreateRequest {
    /// Enforcement field on admin storage quota create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enforcement: Option<String>,

    /// Quota limit bytes field on admin storage quota create request.
    #[serde(rename = "quotaLimitBytes")]
    pub quota_limit_bytes: String,

    /// Scope id field on admin storage quota create request.
    #[serde(rename = "scopeId")]
    pub scope_id: String,

    /// Scope type field on admin storage quota create request.
    #[serde(rename = "scopeType")]
    pub scope_type: String,

    /// Single file limit bytes field on admin storage quota create request.
    #[serde(rename = "singleFileLimitBytes")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub single_file_limit_bytes: Option<String>,
}
