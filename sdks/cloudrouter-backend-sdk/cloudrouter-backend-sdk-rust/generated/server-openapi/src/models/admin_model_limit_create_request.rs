use serde::{Deserialize, Serialize};

/// AdminModelLimitCreateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminModelLimitCreateRequest {
    /// Upstream account group code for the model rate limit.
    #[serde(rename = "accountGroup")]
    pub account_group: String,

    /// model field on AdminModelLimitCreateRequest.
    pub model: String,

    /// rpm field on AdminModelLimitCreateRequest.
    pub rpm: f64,

    /// tpm field on AdminModelLimitCreateRequest.
    pub tpm: String,
}
