use serde::{Deserialize, Serialize};

/// IpLimitRuleItem contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct IpLimitRuleItem {
    /// blockDuration field on IpLimitRuleItem.
    #[serde(rename = "blockDuration")]
    pub block_duration: String,

    /// id field on IpLimitRuleItem.
    pub id: String,

    /// rpm field on IpLimitRuleItem.
    pub rpm: f64,

    /// rps field on IpLimitRuleItem.
    pub rps: f64,

    /// ruleName field on IpLimitRuleItem.
    #[serde(rename = "ruleName")]
    pub rule_name: String,

    /// status field on IpLimitRuleItem.
    pub status: String,

    /// targetIp field on IpLimitRuleItem.
    #[serde(rename = "targetIp")]
    pub target_ip: String,
}
