use serde::{Deserialize, Serialize};

/// AdminTokenLimitCreateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminTokenLimitCreateRequest {
    /// burst field on AdminTokenLimitCreateRequest.
    pub burst: f64,

    /// keyPrefix field on AdminTokenLimitCreateRequest.
    #[serde(rename = "keyPrefix")]
    pub key_prefix: String,

    /// rpd field on AdminTokenLimitCreateRequest.
    pub rpd: f64,

    /// rps field on AdminTokenLimitCreateRequest.
    pub rps: f64,

    /// user field on AdminTokenLimitCreateRequest.
    pub user: String,
}
