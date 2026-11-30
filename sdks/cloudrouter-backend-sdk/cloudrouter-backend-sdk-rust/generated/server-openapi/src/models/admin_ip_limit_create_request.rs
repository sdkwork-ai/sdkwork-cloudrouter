use serde::{Deserialize, Serialize};

/// AdminIpLimitCreateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminIpLimitCreateRequest {
    /// blockDuration field on AdminIpLimitCreateRequest.
    #[serde(rename = "blockDuration")]
    pub block_duration: String,

    /// rpm field on AdminIpLimitCreateRequest.
    pub rpm: f64,

    /// rps field on AdminIpLimitCreateRequest.
    pub rps: f64,

    /// ruleName field on AdminIpLimitCreateRequest.
    #[serde(rename = "ruleName")]
    pub rule_name: String,

    /// targetIp field on AdminIpLimitCreateRequest.
    #[serde(rename = "targetIp")]
    pub target_ip: String,
}
